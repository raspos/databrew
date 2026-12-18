"""Refresh dated HUB 2.0 cards from project releases. Run with Python 3.10+."""

from __future__ import annotations

import csv
import datetime as dt
import gzip
import io
import json
import math
import os
import pathlib
import sys
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "hub2" / "metrics.json"
KST = dt.timezone(dt.timedelta(hours=9))
RAW = "https://raw.githubusercontent.com/raspos/"
LIMIT = 64 * 1024 * 1024
day = dt.date.fromisoformat


def require(condition, message="inconsistent source data"):
    if not condition:
        raise ValueError(message)


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "databrew-hub/2.0"})
    with urllib.request.urlopen(request, timeout=25) as response:
        body = response.read(LIMIT + 1)
    require(len(body) <= LIMIT, "response too large")
    if body[:2] == b"\x1f\x8b":
        with gzip.GzipFile(fileobj=io.BytesIO(body)) as stream:
            body = stream.read(LIMIT + 1)
        require(len(body) <= LIMIT, "uncompressed response too large")
    raw = body.decode("utf-8-sig")
    if url.endswith(".csv"):
        return list(csv.DictReader(io.StringIO(raw)))
    return json.loads(raw)


def num(value, low=0, high=math.inf):
    require(not isinstance(value, bool) and value is not None, "missing number")
    number = float(value)
    require(math.isfinite(number) and low <= number <= high, "invalid range")
    return number


def prob(value):
    return round(num(value, 0, 1) * 100, 2)


def md(date):
    return day(date).strftime("%m.%d")


def signed(value):
    return f"{value:+.2f}".replace("-", "−")


def headline(points, **fields):
    dates = sorted(points)
    require(dates and dates[-1] == fields["as_of"])
    return dict(fields, dates=[md(dates[0]), md(dates[-1])],
                data=[points[d] for d in dates], observation_dates=dates)


def bok():
    base = RAW + "bokwatch/main/site/data/"
    url = base + "awm.json"
    meta, live_doc, series = fetch(base + "meta.json"), fetch(url), fetch(base + "awm_series.json")
    basis = meta["probability_basis"]["representative"]
    require("KOFR OIS 50%" in basis and "통안증권 91일 50%" in basis, "not representative M5")
    live = live_doc["live"]
    date, meeting = live["obs_date"], live["meeting"]
    require(date == meta["latest"] and meeting == min(d for d in meta["upcoming"] if day(d) > day(date)))
    model = live["models"]["M5 OIS+통안채 50:50"]
    require(model["ok"] and model["w_ois"] == .5)
    p = model["p"]
    require(abs(sum(prob(p[k]) for k in ("hold", "cut", "hike")) - 100) < .025)
    require(series["representative"] == "m5" and series["w_ois"] == .5)
    points = {}
    for d, row in sorted(series["meetings"][meeting].items())[-13:]:
        if row["kind"] != "stored" or day(d) > day(date):
            continue
        require(abs(sum(prob(row["m5"][k]) for k in ("hold", "cut", "hike")) - 100) < .025)
        points[d] = prob(row["m5"]["hold"])
    require(points.get(date) == prob(p["hold"]), "live and stored M5 differ")
    return headline(points, as_of=date, source_url=url, updated_at=meta["built"],
                    model="M5", meeting=meeting, label=f"{day(meeting).month}.{day(meeting).day} 금통위 동결 확률",
                    value=f"{prob(p['hold']):.2f}", unit="%", meta=f"종합 예측 M5 · {md(date)} 기준",
                    note=f"{meeting.replace('-', '.')} 금통위 · 종합 예측 M5",
                    comparison_change=round(points[date]-points[sorted(points)[-2]],2) if len(points)>1 else 0)


def lee():
    base = RAW + "lee_watch/main/web/public/data/"
    url = base + "latest.json"
    release = fetch(url)
    date, player = release["data_date"], release["lee"]
    require(release["model"]["status"] == "validated")
    model = release["model"]["selection"]["twS"]
    before, current = prob(player["prev_twS"]), prob(player["twS"])
    previous = player["prev_date"]
    require(day(previous) < day(date))
    period = "전일" if day(date) - day(previous) == dt.timedelta(days=1) else md(previous)
    change = f"{period} 대비 {signed(current - before)}%p"
    hist = fetch(base + "lee-probability.json")["history"]
    points = {r["date"]: prob(r["twS"]) for r in hist if r["type"] == "live"
              and 0 <= (day(date) - day(r["date"])).days < 8}
    require(points.get(date) == current and points.get(previous, before) == before)
    return headline(points, as_of=date, source_url=url, updated_at=release["updated_at"],
                    model=model, label="시즌 투웨이 계약 확률",
                    value=f"{current:.2f}", unit="%", comparison_change=round(current - before, 2),
                    meta=f"{change} · {md(date)} 기준", note=f"모형 추정 · {change}",
                    next_games=[{k:g[k] for k in ("date","home_name","away_name") if k in g}
                                for g in release.get("next_games",[])[:3] if g.get("date")])


def fx():
    url = RAW + "fx-odds/main/data/live_forecasts.csv"
    rows = sorted((r for r in fetch(url) if r["horizon"] == "30" and r.get("model") == "P"), key=lambda r: r["origin"])[-7:]
    require(rows, "no 30-day model P records")
    high, low = {}, {}
    for row in rows:
        d = row["origin"]
        require(row["model"] == "P" and d not in high, "unexpected 30-day model or duplicate")
        require(day(row["target_date"]) - day(d) == dt.timedelta(days=30))
        low[d], high[d] = num(row["pi80_lo"]), num(row["pi80_hi"])
        require(0 < low[d] <= num(row["median"]) <= high[d])
    latest = rows[-1]
    date, target = latest["origin"], latest["target_date"]
    return headline(high, as_of=date, source_url=url, updated_at=latest["recorded_at"],
                    model="P", target_date=target, label="30일 후 원·달러 80% 예측구간",
                    lower=list(low.values()), value=f"{low[date]:,.2f}–{high[date]:,.2f}", unit="원",
                    meta=f"{md(target)} 예측일 · 모델 P · {md(date)} 기준", note=f"{target.replace('-', '.')} 전망 · 모델 P")


def gaemi():
    base = RAW + "gaemi-index/main/data/"
    url = base + "index_summary.json"
    release = fetch(url)
    require(release["representative_index"] == "GAEMI 50 PURE")
    date = release["data_as_of"]
    rows = fetch(base + "index_timeseries.csv")[-12:]
    values = [num(row["GAEMI_50_PURE"]) for row in rows]
    metrics = release["metrics"]["GAEMI_50_PURE"]
    require(rows[-1]["date"] == date and values[-1] == num(metrics["current"]))
    change = num(metrics["daily_change_pct"], -100)
    require(abs((values[-1] / values[-2] - 1) * 100 - change) < .02)
    ticks = [md(rows[0]["date"]), md(date)]
    time = dt.datetime.fromisoformat(release["updated_at"])
    return dict(as_of=date, source_url=url, updated_at=time.replace(tzinfo=KST).isoformat(),
                model="GAEMI 50 PURE", value=f"{values[-1]:,.2f}", unit="pt", stamp=f"{md(date)} 잠정",
                note=f"GAEMI 50 PURE · 전일 대비 {signed(change)}%", series=values, ticks=ticks,
                desc=f"{ticks[0]}~{ticks[1]} 개인 순매수 강도 상위 50종목 지수")


def debt():
    url = "https://debt.databrew.co.kr/data/refi_advanced.json"
    release = fetch(url)
    date = release["curve_date"]
    grid = release["scenario_a_simple_10y"]["grid"]
    values = []
    require(0 <= (day(date) - day(release["as_of_date"])).days <= 62)
    for shock in (-100, 0, 100):
        item = grid[str(shock)]
        require(item["shock_bp"] == shock)
        values.append(round(num(item["annual_increase_bn"]) * 10))
    require(values[0] < values[1] < values[2])
    return dict(as_of=date, source_url=url, model="10년물 일괄 차환", principal_as_of=release["as_of_date"],
                value=f"+{values[1]:,}", unit="억 달러", stamp=f"{md(date)} 금리",
                note=f"1년 내 만기 국채 · {md(date)} 금리 유지 가정", brief="1년 내 만기 · 금리 유지 가정",
                series=values, ticks=["−1%p", "유지", "+1%p"], desc="금리별 연 이자 증가액 가정, 억 달러")


def hacking():
    url = RAW + "hacking-watch/main/data/incidents.json"
    db = fetch(url)
    date = day(db["updated"])
    counts = [0] * date.month
    seen = set()
    for item in db["incidents"]:
        if item.get("hidden") or item["verification"] not in ("공식 확인", "복수 출처 확인"):
            continue
        require(item["id"] not in seen)
        seen.add(item["id"])
        dates = item["dates"]
        observed = day(next(dates[k] for k in ("disclosed", "reported", "detected", "occurred") if dates.get(k)))
        require(observed <= date)
        if observed.year == date.year:
            counts[observed.month - 1] += 1
    require(seen and sum(counts), "no confirmed incidents in release")
    start = max(1, date.month - 5)
    return dict(as_of=date.isoformat(), source_url=url, model="공식·복수 출처 확인", stamp=f"{date:%m.%d} 기준",
                label=f"{date.year}년 확인된 금융권 보안 사고", value=f"{sum(counts):,}", unit="건",
                note="공식 발표 또는 복수 출처로 확인", series=counts[start-1:],
                ticks=[str(i) for i in range(start, date.month + 1)], desc=f"{start}~{date.month}월 월별 사고 건수")


def records():
    url = "https://records.databrew.co.kr/data/distance/90.json.gz"
    data = fetch(url)["summary"]
    date, n, peak = data["asOf"], data["count"], data["atPeakCount"]
    require(data["days"] == 90 and 0 <= peak <= n and n > 0)
    require(abs(num(data["atPeakShare"]) - 100 * peak / n) < .01)
    return dict(as_of=date, source_url=url, model="90일 거래 그룹", stamp=f"{md(date)} 기준",
                value=f"{100 * peak / n:.1f}", unit="%", series=[peak, n-peak], ticks=["고점 도달", "고점 미달"],
                note=f"최근 90일 · 단지와 전용면적별 {n:,}개 그룹", brief=f"최근 90일 · {peak:,} / {n:,}개 그룹",
                desc=f"고점 도달 {peak:,}개와 미달 {n-peak:,}개 그룹")


def scorecard():
    url = "https://scorecard.databrew.co.kr/improvement_data.json"
    report = fetch(url)
    meta = report["metadata"]
    ranked = sorted(((num(c["cii"]["score"], 0, 100), c["name"]) for c in report["companies"]
                     if c["eligible"] and c["cii"]["score"] is not None), reverse=True)[:3]
    require(len(ranked) == 3)
    values, names = zip(*ranked)
    return dict(as_of=f"{meta['periodEnd']}-12-31", source_url=url, model="CII",
                updated_at=meta["generatedAt"], stamp=f"{meta['periodStart']}–{meta['periodEnd']}",
                label=f"재무 개선도 잠정 1위 {names[0]}", value=f"{values[0]:.1f}", unit="점",
                series=[round(n, 1) for n in values], ticks=list(names))


def leegpt():
    url = "https://leegpt.databrew.co.kr/data/signal.json"
    week = fetch(url)["periods"]["7d"]
    start, date = week["start_date"], week["end_date"]
    require(week["comparable"] and (day(date) - day(start)).days == 6)
    row = next(r for r in week["categories"] if r["category"] == "외교·통상")
    n, count = week["total_segments"], row["count"]
    previous, current = num(row["prev_share_pct"], 0, 100), num(row["share_pct"], 0, 100)
    require(abs(100 * count / n - current) < .051)
    delta = num(row["delta_share_pct"], -100, 100)
    require(abs(current - previous - delta) < .16)
    note = f"{n:,}건 중 {count:,}건 · 전주 대비 {delta:+.1f}%p".replace("-", "−")
    return dict(as_of=date, model="7일 공개 발언 분절 비중", source_url=url,
                value=f"{current:.1f}", unit="%", note="주간 발언 " + note, brief=note,
                stamp=f"{md(start)}–{md(date)}", series=[previous, current], ticks=["직전 7일", "최근 7일"],
                desc=f"직전 7일 {previous:.1f}%, 최근 7일 {current:.1f}%")


def politube():
    url = "https://politube.databrew.co.kr/data/dashboard.json"
    data = fetch(url)
    news, outlets, date = data["news"], data["outlets_count"], data["as_of"]
    require(data["status"]["news"]["state"] == "ok" and news["scope"] == "reviewed_keyword_search_sample")
    n, quote = news["days30"], news["direct_citations30"]
    require(0 <= quote <= n and n > 0)
    return dict(as_of=date, source_url=url, model="최근 30일 검색 표본", updated_at=data["built_at"],
                stamp=f"{md(date)} 기준", value=f"{100 * quote / n:.1f}", unit="%",
                series=[quote, n-quote], ticks=["직접 인용", "그 외"],
                note=f"최근 30일 · {outlets}개 매체 표본 {n:,}건 중 {quote:,}건",
                brief=f"30일간 {outlets}개 매체 · {n:,}건 중 {quote:,}건",
                desc=f"원문 확인 기사 {n:,}건 중 직접 인용 {quote:,}건")


def bibigo():
    base = "https://bibigo.databrew.co.kr/data/mandu-bigmac/"
    url = base + "mandu_observations.json"
    data = fetch(url)
    rates = fetch(base + "fx_20261016.json")
    prices = []
    for country in ("KOR", "ESP"):
        row, = [r for r in data if r["country_iso3"] == country and r["verification_status"] == "USER_CSV_PRIMARY"]
        require(row["checked_date"] == rates["checked_date"] and row["available"])
        krw = rates["krw_per_currency"][row["currency"]]
        prices.append(num(row["listed_price"]) * num(krw) * 100 / num(row["grams"]))
    kr, es = map(round, prices)
    return dict(as_of=rates["checked_date"], source_url=url, model="판매처 표본 가격", fx_date=rates["date"],
                stamp=f"{md(rates['checked_date'])} 조사", value=f"{prices[1]/prices[0]:.2f}", unit="배",
                series=[kr, es], ticks=["한국", "스페인"], note=f"100g당 한국 {kr:,}원 · 스페인 {es:,}원",
                brief=f"100g당 {kr:,}원 → {es:,}원")


def son7():
    url = "https://son7.databrew.co.kr/data/goals.json"
    data = fetch(url)
    goals, date = data["goals"], data["meta"]["as_of"]
    n = len(goals)
    require(n == data["meta"]["total"] == len({r["id"] for r in goals}) and n > 0)
    require(max(day(r["date"]) for r in goals) <= day(date))
    years = range(day(date).year - 6, day(date).year + 1)
    counts = [sum(day(g["date"]).year == y for g in goals) for y in years]
    national = sum(r["team"] == "korea" for r in goals)
    return dict(as_of=date, model="클럽 1군 공식전·A매치", source_url=url,
                stamp=f"{md(date)} 기준", value=str(n), unit="골",
                note=f"클럽 {n-national}골 · 국가대표 {national}골",
                series=counts, ticks=[str(y)[-2:] for y in years], desc=f"{years[0]}~{years[-1]} 연도별 득점")


def seyoung():
    url = "https://seyoung.databrew.co.kr/data/archive.json"
    report = fetch(url)
    seasons = sorted(report["summaries"]["an"]["seasons"], key=lambda row: row["year"])[-7:]
    last = seasons[-1]
    date = max(r["date"] for r in report["matches"] if r.get("status") == "completed"
               and "an" in (r.get("p1"), r.get("p2")))
    require(day(date).year == last["year"])
    for row in seasons:
        require(row["wins"] + row["losses"] == row["n"] and row["n"] > 0)
        require(abs(num(row["rate"], 0, 1) - row["wins"]/row["n"]) < .0001)
    values = [round(100 * r["rate"], 1) for r in seasons]
    ticks = [str(row["year"]) + "년" for row in (seasons[0], last)]
    return dict(as_of=date, source_url=url, model="연간 수록 경기 승률",
                label=f"{last['year']}년 아카이브 수록 경기 승률", value=f"{values[-1]:.1f}",
                unit="%", stamp=f"{md(date)}까지", series=values, ticks=ticks,
                note=f"{last['n']}경기 중 {last['wins']}승 {last['losses']}패", desc="~".join(ticks) + " 경기 승률")


def ewar():
    base = "https://ewar.databrew.co.kr/data/"
    url = base + "ewar.json"
    meta, players = fetch(base + "validation.json"), fetch(url)["players"]
    year = max(r["y"] for r in players)
    ranked = sorted((r for r in players if r["y"] == year and r["rk"]), key=lambda r: r["rk"])[:3]
    require([r["rk"] for r in ranked] == [1, 2, 3] and year in meta["holdout_years"])
    values = [num(r["d"]) for r in ranked]
    require(all(abs(r["a"] - r["e"] - r["d"]) < .02 for r in ranked))
    top = ranked[0]
    return dict(as_of=meta["generated"][:10], source_url=url, model=meta["chosen"],
                label=f"기대 대비 WAR 1위, {top['t']} {top['n']}",
                stamp=f"{year} 시즌", value=f"{values[0]:+.2f}", unit="승",
                note=f"기대 WAR {top['e']:.2f} → 실제 {top['a']:.2f} · 근사치",
                brief=f"기대 {top['e']:.2f} → 실제 {top['a']:.2f} · 근사치",
                series=values, ticks=[r["n"] for r in ranked])


def parcel():
    url = "https://parcel.databrew.co.kr/data/statistics.json"
    report = fetch(url)
    summary = report["headline"]
    rates = {r["code"]: round(num(r["perCapita"]), 1) for r in report["comparison"]["countries"]}
    require(rates["KOR"] == summary["perCapita"] == round(summary["volume"] / summary["population"], 1))
    note = f"약 {summary['days']/rates['KOR']:.1f}일에 한 상자"
    year = summary["year"]
    return dict(as_of=f"{year}-12-31", updated_at=report["retrieved"], source_url=url,
                model="연간 물동량 / 세계은행 연앙인구", stamp=f"{year}년",
                value=f"{rates['KOR']:.1f}", unit="개", brief=note,
                note=f"연간 {summary['volume']/1e8:.1f}억 개 · {note}",
                series=[rates[c] for c in ("KOR", "USA", "JPN")], ticks=["한국", "미국", "일본"],
                desc=f"한국·미국·일본 {year}년 전후 1인당 연간 택배 물동량")


SOURCES = {"bok": (bok, 5), "lee": (lee, 3), "fx": (fx, 5), "gaemi": (gaemi, 6),
           "parcel": (parcel, 600),
           "son7": (son7, 45), "seyoung": (seyoung, 60), "ewar": (ewar, 365),
           "leegpt": (leegpt, 3), "politube": (politube, 3), "bibigo": (bibigo, 365),
           "hacking": (hacking, 7), "debt": (debt, 7), "records": (records, 10), "scorecard": (scorecard, 550)}


def refresh(previous, sources, now):
    """Isolate errors per source, retaining original observation and update times."""
    result = dict(previous)
    today = now.date()

    def collect(key):
        reader, max_age = sources[key]
        old = previous.get(key)
        try:
            card = reader()
            date = day(card["as_of"])
            require(date <= today, "future observation")
            if old:
                require(date >= day(old["as_of"]), "older than last valid release")
            card["status"] = "stale" if (today - date).days > max_age else "ok"
            if "meeting" in card and day(card["meeting"]) < today:
                card["status"] = "stale"
            if "updated_at" not in card:
                same = old and all(v == old.get(k) for k, v in card.items() if k != "status")
                card["updated_at"] = old["updated_at"] if same else now.isoformat(timespec="seconds")
                card["updated_at_basis"] = "hub_sync"
            return key, card
        except Exception as exc:
            print(f"{key}: {type(exc).__name__}: {exc}", file=sys.stderr)
            return key, dict(old, status="delayed") if old else None

    with ThreadPoolExecutor(max_workers=5) as pool:
        for key, card in pool.map(collect, sources):
            if card:
                result[key] = card
    return result


def main():
    previous = json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    result = refresh(previous, SOURCES, dt.datetime.now(KST))
    require(result, "no verified sources")
    if result != previous:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        payload = json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False, sort_keys=True) + "\n"
        with tempfile.NamedTemporaryFile("w", dir=OUTPUT.parent, encoding="utf-8", delete=False) as out:
            out.write(payload)
        os.replace(out.name, OUTPUT)
    for key, card in result.items():
        print(key, card["as_of"], card["status"])


if __name__ == "__main__":
    main()

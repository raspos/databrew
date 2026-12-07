"""Tests for source-dated databrew NOW without network access."""
import datetime as dt
import importlib.util
import pathlib
import unittest
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("now_build", ROOT / "scripts" / "build_now_activity.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


class NowBuildTests(unittest.TestCase):
    def test_existing_project_inventory_is_not_a_launch_event(self):
        projects = mod.parse_projects()
        self.assertGreaterEqual(len(projects), 26)
        self.assertTrue(any(p["name"] == "서울 아파트 신고가 트래커" for p in projects))
        self.assertTrue(any(p["name"] == "이재명 X 트래커" and p["paused"] for p in projects))

    @staticmethod
    def bok_fixture(root, day, *, snapshot_day=None, tenor="ois_3m", kind="stored",
                    hike=.4045, hold=.5955, cut=0, ois=.0527, msb=.756333):
        meeting = "2027-01-14"
        return {
            root + "meta.json": {"latest": day, "built": "2026-12-07T01:04+09:00"},
            root + "snapshots/" + day + ".json": {
                "asof": snapshot_day or day, "r0": 3.25,
                "inputs": [{"id": "ktb3y", "date": day, "rate": 3.642, "chg_bp": -7.4}],
                # The snapshot identifies the meeting. Its OIS probability is not
                # the representative result and must not override the stored row.
                "scenarios": {"0": {"meetings": [{
                    "date": meeting, "p_hike": .049, "p_hold": .951,
                    "method": "kofr_ois", "in_range": True,
                }]}}},
            root + "awm_series.json": {"w_ois": .5, "meetings": {meeting: {day: {
                "m5": {"hike": hike, "hold": hold, "cut": cut},
                "ois": {"hike": ois, "hold": 1 - ois, "cut": 0},
                "msb91": {"hike": msb, "hold": 1 - msb, "cut": 0},
                "kind": kind, "ois_source": tenor,
            }}}},
        }

    def test_bok_uses_published_december_2_row_and_tenor(self):
        reads = self.bok_fixture(mod.BASE["bok"] + "data/", "2026-12-02")
        with patch.object(mod, "read_url", side_effect=reads.__getitem__):
            result = mod.bok_update()
        self.assertIn("40.45%", result["title"])
        self.assertIn("2026-12-02 시장금리 기준", result["text"])
        self.assertIn("합성 3개월 KOFR OIS 모형의 단독 인상확률 5.27%", result["text"])
        self.assertIn("동결확률 59.55%, 인하확률 0.00%", result["text"])
        self.assertEqual(result["components"]["weights"], [.5, .5])
        self.assertEqual(result["components"]["msb91"], .756333)

    def test_bok_uses_published_december_4_hold_and_cut(self):
        reads = self.bok_fixture(mod.BASE["bok"] + "data/", "2026-12-04",
                                 hike=.3977, hold=.5941, cut=.0082, ois=0, msb=.795381)
        with patch.object(mod, "read_url", side_effect=reads.__getitem__):
            result = mod.bok_update()
        self.assertIn("39.77%", result["title"])
        self.assertIn("동결확률 59.41%, 인하확률 0.82%", result["text"])

    def test_bok_prefers_newer_valid_public_github_release(self):
        reads = self.bok_fixture(mod.BASE["bok"] + "data/", "2026-12-02")
        reads.update(self.bok_fixture(mod.BOK_GITHUB_DATA, "2026-12-04", tenor="ois_1m"))
        with patch.object(mod, "read_url", side_effect=reads.__getitem__):
            result = mod.bok_update()
        self.assertEqual(result["release_channel"], "github")
        self.assertEqual(result["day"], "2026-12-04")
        self.assertIn("합성 1개월 KOFR OIS", result["text"])

    def test_bok_does_not_publish_mismatched_or_retro_release(self):
        for invalid in ({"snapshot_day": "2026-12-02"}, {"kind": "retro"}):
            reads = self.bok_fixture(mod.BASE["bok"] + "data/", "2026-12-02")
            reads.update(self.bok_fixture(mod.BOK_GITHUB_DATA, "2026-12-04", **invalid))
            with patch.object(mod, "read_url", side_effect=reads.__getitem__):
                result = mod.bok_update()
            self.assertEqual(result["release_channel"], "pages")
            self.assertEqual(result["day"], "2026-12-02")

    def test_bok_same_day_prefers_live_pages_release(self):
        reads = self.bok_fixture(mod.BASE["bok"] + "data/", "2026-12-04")
        reads.update(self.bok_fixture(mod.BOK_GITHUB_DATA, "2026-12-04", tenor="ois_1m"))
        with patch.object(mod, "read_url", side_effect=reads.__getitem__):
            result = mod.bok_update()
        self.assertEqual(result["release_channel"], "pages")
        self.assertIn("합성 3개월 KOFR OIS", result["text"])

    def test_project_stories_are_concise_3_to_4_line_intros(self):
        projects = mod.parse_projects()
        self.assertGreaterEqual(len(projects), 27)
        self.assertTrue(any(p['id'] == 'sahoegwabudo' for p in projects))
        for project in projects:
            # New cards can publish before a longer, human-edited intro is added.
            with self.subTest(project=project["id"]):
                if project["story"]:
                    self.assertGreaterEqual(len(project["story"]), 90)
                    self.assertLessEqual(len(project["story"]), 150)

    def test_fx_uses_reference_rate_not_1530_spot(self):
        item = {
            "base_date": "2026-11-20", "spot": 1355.2, "change": -2.3,
            "horizons": {"7": {"selected": "A", "models": {"A": {"pi80": [1330, 1370]}}},
                         "30": {"selected": "A", "models": {"A": {"pi80": [1300, 1400]}}}}
        }
        with patch.object(mod, "read_url", return_value=item):
            result = mod.fx_update()
        self.assertIn("1,355.20원", result["title"])
        self.assertIn("1,330.0~1,370.0원", result["text"])
        self.assertGreaterEqual(result["sentence_count"], 5)
        self.assertIn("매매기준율", result["source"])

    def test_apt_verification_disables_metric(self):
        item = {"negoIndex": {"asOf": "2026-11-20", "status": "HELD_VERIFICATION",
                              "currentNegoLevel": 4.45}}
        with patch.object(mod, "read_url", return_value=item):
            result = mod.apt_update()
        self.assertIn("검증 중", result["title"])
        self.assertNotIn("4.45", result["title"])

    def test_apt_numeric_index_when_published(self):
        item = {"negoIndex": {"asOf": "2026-11-20", "currentNegoLevel": 4.45,
                              "changes": {"1d": {"deltaPctPoint": -0.2}}}}
        with patch.object(mod, "read_url", return_value=item):
            result = mod.apt_update()
        self.assertIn("+4.45%", result["title"])
        self.assertIn("-0.20%p", result["text"])

    def test_records_are_contract_date_trailing_thirty(self):
        meta = {"snapshotDate": "2026-11-21", "asOf": "2026-11-21T10:31+09:00"}
        days = {"2026-11-21": {"records": 2}, "2026-11-20": {"records": 3},
                "2026-10-21": {"records": 500}}
        with patch.object(mod, "read_url", side_effect=[meta, days]):
            result = mod.records_update()
        self.assertIn("5건", result["title"])
        self.assertEqual(result["day"], "2026-11-21")
        self.assertIn("계약일", result["text"])


    def test_story_summaries_and_watch_history_published(self):
        import json
        payload = json.loads((ROOT / "now" / "activity.json").read_text(encoding="utf-8"))
        self.assertEqual(payload["schema_version"], 3)
        self.assertGreaterEqual(len(payload["stories"]), 4)
        story = next((s for s in payload["stories"] if s["id"] == "20261121-atls"), None)
        self.assertIsNotNone(story, "사회과부도 기사가 NOW에 반영되지 않음")
        self.assertEqual(len(story["summary_lines"]), 5)
        for item in payload["stories"]:
            self.assertTrue(4 <= len(item["summary_lines"]) <= 5)
        self.assertEqual({w["service"] for w in payload["watch"]} - {"lee"},
                         {"bok", "fx", "debt", "apt", "records"})
        for post in payload["watch"]:
            self.assertGreaterEqual(post["sentence_count"], 5)
            self.assertGreaterEqual(len(post["text"].split(". ")), 5)
        bok = next(p for p in payload["watch"] if p["service"] == "bok")
        self.assertEqual(bok["components"]["weights"], [0.5, 0.5])
        self.assertIn("50:50", bok["title"])
        for key in ("kofr_ois", "msb91"):
            self.assertTrue(0 <= bok["components"][key] <= 1)

    def test_now_frontend_shows_all_watch_services_and_source_checks(self):
        page = (ROOT / "now" / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="watch-quick"', page)
        self.assertIn('WATCH 06', page)
        self.assertIn("load('source-status.json')", page)
        self.assertIn('id="watch-service-list"', page)
        self.assertIn("원본 조회 오류 · 기존 기록 유지", page)
        self.assertIn("서비스 공개 · 정기 수치 자동 연동 전", page)

    def test_watch_catalog_includes_debt_pay_without_inventing_prices(self):
        names = [x[0] for x in mod.WATCH_CATALOG]
        self.assertEqual(names, ["bok", "fx", "debt", "pay", "apt", "records", "lee"])
        result = mod.source_report(
            "2026-11-24T10:00:00+09:00",
            {"fx": {"service": "fx", "day": "2026-11-23", "source_at": "2026-11-23"}},
            {"bok": {"id": "bok", "last_success_at": "2026-11-23T18:58:07+09:00"}},
            {"watch:bok:2026-11-20": {
                "service": "bok", "day": "2026-11-20", "source_at": "2026-11-23T09:07+09:00"
            }},
        )
        services = {p["id"]: p for p in result["services"]}
        self.assertEqual(len(services), 7)
        self.assertEqual(services["bok"]["state"], "error")
        self.assertEqual(services["bok"]["observed_day"], "2026-11-20")
        self.assertEqual(services["bok"]["lag_days"], 4)
        self.assertEqual(services["bok"]["last_success_at"], "2026-11-23T18:58:07+09:00")
        self.assertEqual(services["fx"]["state"], "ok")
        self.assertEqual(services["fx"]["lag_days"], 1)
        self.assertEqual(services["pay"]["state"], "project")
        self.assertIsNone(services["pay"]["observed_day"])
        # DEBT now has a verified daily reader; with no result it is a source error, never a project card.
        self.assertEqual(services["debt"]["state"], "error")

    def test_debt_uses_ranges_not_unverified_probabilities(self):
        forecast = {
            "as_of_date": "2026-11-27", "retrieved_at": "2026-12-01T00:39:00Z",
            "current_yield": 4.94, "chg_1d_bp": 9.0,
            "horizons": {
                "7d": {"expected_range_80": [4.76, 5.12], "prob_up": 47.1, "surge_prob_25bp": 2.5},
                "30d": {"expected_range_80": [4.58, 5.3], "prob_up": 42.0, "surge_prob_25bp": 15.1},
                "90d": {"expected_range_80": [4.31, 5.57], "prob_up": 45.4, "surge_prob_25bp": 22.1},
            },
            "korea_bonds": {"as_of_date": "2026-11-27", "ktb_10y": {"yield": 3.832, "chg_1d_bp": 4.2},
                            "spread_us10y_kr10y_bp": 110.8},
        }
        with patch.object(mod, "read_url", return_value=forecast):
            result = mod.debt_update()
        self.assertEqual(result["id"], "watch:debt:2026-11-27")
        self.assertEqual(result["service"], "debt")
        self.assertIn("4.94%", result["title"])
        self.assertIn("4.58~5.30%", result["title"])
        self.assertIn("4.31~5.57%", result["text"])
        self.assertIn("3.832%", result["text"])
        self.assertEqual(result["source_at"], "2026-12-01T09:39+09:00")
        # Probabilities the service itself withholds ("모델 검증 중") must never leak into NOW.
        for forbidden in ("47.1", "42.0", "45.4", "15.1", "22.1", "2.5%"):
            self.assertNotIn(forbidden, result["text"])
        bad = dict(forecast); bad["horizons"] = {"7d": {"expected_range_80": [5.0, 4.0]}}
        with patch.object(mod, "read_url", return_value=bad):
            with self.assertRaises(ValueError):
                mod.debt_update()

    def test_source_status_separate_from_market_data(self):
        self.assertNotEqual(mod.SOURCE_STATUS, mod.OUTPUT)
        body = mod.source_report("2026-11-24T10:00:00+09:00", {}, {}, {})
        self.assertEqual(body["checked_at"], "2026-11-24T10:00:00+09:00")
        self.assertFalse(any(x["observed_day"] for x in body["services"]))

    def test_new_story_article_auto_extract(self):
        rows = mod._auto_story_lines({"url": "articles/20261119-t0xh/"})
        self.assertTrue(4 <= len(rows) <= 5)

if __name__ == "__main__":
    unittest.main()

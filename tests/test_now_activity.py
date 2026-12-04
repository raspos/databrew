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

    def test_bok_equal_weight_ois_and_msb91(self):
        meta = {"latest": "2026-11-20", "built": "2026-11-21T11:09+09:00",
                "upcoming": ["2026-11-26", "2027-01-14", "2027-02-25"]}
        snapshot = {
            "asof": "2026-11-20", "r0": 3.0,
            "inputs": [
                {"id": "msb91", "date": "2026-11-20", "rate": 3.198, "spread": -0.035},
                {"id": "cd91", "date": "2026-11-20", "rate": 3.39, "spread": 0.18},
                {"id": "ktb3y", "date": "2026-11-20", "rate": 3.642, "chg_bp": -7.4}
            ],
            "scenarios": {"0": {"meetings": [{
                "date": "2026-11-26", "p_hike": 0.6494,
                "p_hold": 0.3506, "expected": 3.1624,
                "source": "KOFR OIS(자체 산출)", "method": "kofr_ois",
                "ois_source": "1개월 OIS", "in_range": True,
                "cd91": {"p_hike": 0.8049}
            }]}}
        }
        reads = {
            mod.BASE["bok"] + "data/meta.json": meta,
            mod.BASE["bok"] + "data/snapshots/2026-11-20.json": snapshot
        }
        with patch.object(mod, "read_url", side_effect=lambda url: reads[url]):
            result = mod.bok_update()
        self.assertIn("81.3%", result["title"])
        self.assertIn("50:50", result["title"])
        self.assertIn("64.9%", result["text"])
        self.assertIn("97.6%", result["text"])
        self.assertNotIn("CD 91일 기준", result["text"])
        self.assertEqual(result["sentence_count"], 8)
        self.assertEqual(result["components"]["weights"], [0.5, 0.5])
        self.assertAlmostEqual(result["components"]["msb91"], 0.97576, places=4)

    def test_bok_prefers_newer_valid_public_github_release(self):
        page = {
            "latest": "2026-11-20",
            "upcoming": ["2026-11-26", "2027-01-14"]
        }
        github = {
            "latest": "2026-11-23",
            "upcoming": ["2026-11-26", "2027-01-14"]
        }
        reads = {
            mod.BASE["bok"] + "data/meta.json": page,
            mod.BASE["bok"] + "data/snapshots/2026-11-20.json": {
                "asof": "2026-11-20", "r0": 3.0,
            },
            mod.BOK_GITHUB_DATA + "meta.json": github,
            mod.BOK_GITHUB_DATA + "snapshots/2026-11-23.json": {
                "asof": "2026-11-23", "r0": 3.0,
            }
        }
        with patch.object(mod, "read_url", side_effect=lambda url: reads[url]):
            meta, snap, release = mod._bok_latest_release()
        self.assertEqual(release, "github")
        self.assertEqual(meta["latest"], "2026-11-23")
        self.assertEqual(snap["asof"], "2026-11-23")

    def test_bok_rejects_mismatched_github_snapshot(self):
        reads = {
            mod.BASE["bok"] + "data/meta.json": {"latest": "2026-11-20"},
            mod.BASE["bok"] + "data/snapshots/2026-11-20.json": {
                "asof": "2026-11-20", "r0": 3.0,
            },
            mod.BOK_GITHUB_DATA + "meta.json": {"latest": "2026-11-23"},
            mod.BOK_GITHUB_DATA + "snapshots/2026-11-23.json": {
                "asof": "2026-11-20", "r0": 3.0,
            }
        }
        with patch.object(mod, "read_url", side_effect=lambda url: reads[url]):
            _, snap, release = mod._bok_latest_release()
        self.assertEqual(release, "pages")
        self.assertEqual(snap["asof"], "2026-11-20")

    def test_bok_same_day_prefers_live_pages_release(self):
        meta = {"latest": "2026-11-23"}
        reads = {
            mod.BASE["bok"] + "data/meta.json": meta,
            mod.BASE["bok"] + "data/snapshots/2026-11-23.json": {
                "asof": "2026-11-23", "r0": 3.0,
            },
            mod.BOK_GITHUB_DATA + "meta.json": meta,
            mod.BOK_GITHUB_DATA + "snapshots/2026-11-23.json": {
                "asof": "2026-11-23", "r0": 3.0,
            }
        }
        with patch.object(mod, "read_url", side_effect=lambda url: reads[url]):
            _, _, release = mod._bok_latest_release()
        self.assertEqual(release, "pages")

    def test_bok_20261123_official_snapshot_91day_calibration(self):
        # Regression anchored to the actual 2026-11-23 public snapshot.
        msb, msb_rate = mod._msb91_model("2026-11-23", 3.280, -0.035, 3.0,
                                         ["2026-11-26", "2027-01-14"])
        cd, cd_rate = mod._msb91_model("2026-11-23", 3.390, 0.18, 3.0,
                                       ["2026-11-26", "2027-01-14"])
        self.assertAlmostEqual(cd, .7437, places=4)
        self.assertAlmostEqual(msb, .70735, places=4)
        self.assertAlmostEqual(0.5 * (msb + .5816), .64447, places=4)

    def test_91day_cd_model_reproduces_official_calibration(self):
        prob, _ = mod._msb91_model("2026-11-20", 3.39, 0.18, 3.0,
                                   ["2026-11-26", "2027-01-14", "2027-02-25"])
        self.assertAlmostEqual(prob, 0.8049, places=4)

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

"""Offline tests for the front-page feed and last-good fallback."""
import datetime as dt
import importlib.util
import pathlib
import unittest
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("metrics", ROOT / "scripts/hub_metrics.py")
metrics = importlib.util.module_from_spec(spec)
spec.loader.exec_module(metrics)


class HubMetricsTests(unittest.TestCase):
    def test_bok_uses_stored_blend_not_ois(self):
        date, meeting = "2026-12-17", "2027-01-14"
        meta = dict(upcoming=[meeting], latest=date, built=date, probability_basis={"representative":"합성 KOFR OIS 50% + 통안증권 91일 50%"})
        row = dict(kind="stored", ois_source="ois_3m", m5=dict(hold=.8, hike=.2, cut=0),
                   msb91=dict(hold=.6, hike=.4, cut=0), ois=dict(hold=1, hike=0, cut=0))
        data = dict(w_ois=.5, representative="m5", meetings={meeting: {date: row}})
        live = dict(live=dict(obs_date=date, meeting=meeting, models={"M5 OIS+통안채 50:50":dict(ok=True,w_ois=.5,p=row["m5"])}))
        with patch.object(metrics, "fetch", side_effect=[meta, live, data]):
            self.assertEqual(metrics.bok()["value"], "80.00")
        row["kind"] = "retro"
        with patch.object(metrics, "fetch", side_effect=[meta, live, data]), self.assertRaises(ValueError):
            metrics.bok()

    def test_lee_contract_delta_is_percentage_points(self):
        date = "2026-12-17"
        release = dict(data_date=date, updated_at=date,
                       model=dict(status="validated", selection={"twS": "M2"}),
                       lee=dict(twS=.2496, prev_twS=.2556, prev_date="2026-12-16", anyS=.75))
        with patch.object(metrics, "fetch", side_effect=[release, {"history": [
                dict(date=date, type="live", twS=.2496)]}]):
            result = metrics.lee()
            self.assertEqual(result["value"], "24.96")
            self.assertEqual(result["comparison_change"], -.6)

    def test_fx_uses_30_day_interval(self):
        row = dict(origin="2026-12-18", target_date="2027-01-17", horizon="30", model="P",
                   median=1349.9, pi80_lo=1306.61, pi80_hi=1394.62, recorded_at="2026-12-18")
        with patch.object(metrics, "fetch", return_value=[{"horizon": "7"}, row]):
            self.assertEqual(metrics.fx()["value"], "1,306.61–1,394.62")
        for change in [dict(pi80_lo=None), dict(pi80_hi=1250), dict(model="C")]:
            with patch.object(metrics, "fetch", return_value=[row | change]), self.assertRaises(ValueError):
                metrics.fx()

    def test_failures_do_not_replace_previous_observations(self):
        now = dt.datetime(2026, 12, 18, tzinfo=metrics.KST)
        old = dict(as_of="2026-12-16", value="4.2", updated_at="2026-12-17")
        failed = dict(network=lambda: self.fail("offline"), past=lambda: dict(as_of="2026-12-10"),
                      future=lambda: dict(as_of="2026-12-20"))
        previous = {key: old for key in failed}
        sources = {key: (reader, 2) for key, reader in failed.items()}
        sources["stale"] = (lambda: dict(old), 1)
        with patch.object(metrics.sys, "stderr"):
            result = metrics.refresh(previous, sources, now)
        for key in failed:
            self.assertEqual(result[key], dict(old, status="delayed"))
        self.assertEqual(result["stale"]["status"], "stale")

    def test_no_missing_number_becomes_zero(self):
        for value in (None, False, "nan", "inf", -.01, 1.2):
            with self.assertRaises(ValueError):
                metrics.prob(value)
        self.assertEqual(metrics.prob(0), 0)


if __name__ == "__main__":
    unittest.main()

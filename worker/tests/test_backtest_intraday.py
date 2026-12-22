from __future__ import annotations

import unittest
from datetime import date, datetime, time, timedelta, timezone

import pandas as pd

from worker.backtest import (
    build_intraday_config,
    compute_intraday_features,
    fee_cost,
    simulate_intraday,
)


def _intraday_frame(days: int = 7, base: float = 1000.0) -> pd.DataFrame:
    rows = []
    start = date(2026, 1, 5)
    for d in range(days):
        day = start + timedelta(days=d)
        t = datetime.combine(day, time(9, 0))
        end = datetime.combine(day, time(15, 45))
        i = 0
        while t <= end:
            price = base + d * 2 + i * 0.05
            ts = t.replace(tzinfo=timezone.utc) - timedelta(hours=7)
            rows.append(
                {
                    "ts": ts,
                    "open": price,
                    "high": price * 1.001,
                    "low": price * 0.999,
                    "close": price,
                    "volume": 1_000_000,
                }
            )
            t += timedelta(minutes=5)
            i += 1
    return pd.DataFrame(rows)


class IntradayFeatureTests(unittest.TestCase):
    def test_decision_row_ignores_bars_after_decision_time(self) -> None:
        config = build_intraday_config()
        base = _intraday_frame()
        altered = base.copy()
        wib = pd.to_datetime(altered["ts"], utc=True).dt.tz_convert("Asia/Jakarta")
        mask = (wib.dt.date == date(2026, 1, 11)) & (wib.dt.time > time(10, 15))
        altered.loc[mask, ["open", "high", "low", "close"]] = 5000.0
        f1 = compute_intraday_features(base, "TEST", config)
        f2 = compute_intraday_features(altered, "TEST", config)
        self.assertEqual(len(f1), 7)
        pd.testing.assert_series_equal(f1["score"], f2["score"])
        pd.testing.assert_series_equal(f1["eligible"], f2["eligible"])

    def test_entry_is_next_bar_open_and_exit_is_afternoon_close(self) -> None:
        config = build_intraday_config({"min_avg_value": 0})
        frame = _intraday_frame()
        features = compute_intraday_features(frame, "TEST", config)
        row = features.iloc[-1]
        wib = pd.to_datetime(frame["ts"], utc=True).dt.tz_convert("Asia/Jakarta")
        day = wib.dt.date == row["date"]
        day_frame = frame[day].copy()
        day_wib = wib[day]
        entry_open = float(day_frame.loc[day_wib.dt.time == time(10, 20), "open"].iloc[0])
        exit_close = float(day_frame.loc[day_wib.dt.time == time(15, 30), "close"].iloc[0])
        self.assertAlmostEqual(float(row["entry_raw"]), entry_open, places=6)
        self.assertAlmostEqual(float(row["exit_raw"]), exit_close, places=6)
        self.assertEqual(row["entry_time"], "10:20")
        self.assertEqual(row["exit_label"], "15:30")
        self.assertTrue(bool(row["eligible"]))

    def test_intraday_config_defaults(self) -> None:
        config = build_intraday_config()
        self.assertEqual(config["mode"], "morning_intraday")
        self.assertEqual(config["decision_time"], "10:15")
        self.assertEqual(config["exit_time"], "15:30")
        self.assertEqual(config["min_trading_days"], 10)


class IntradaySimulationTests(unittest.TestCase):
    def _panel(self) -> pd.DataFrame:
        day = date(2026, 3, 2)
        rows = []
        for ticker, entry_raw, exit_raw in (("AAAA", 1000.0, 1020.0), ("BBBB", 2000.0, 1960.0)):
            rows.append(
                {
                    "date": day,
                    "ticker": ticker,
                    "close": entry_raw,
                    "score": 90.0,
                    "eligible": True,
                    "entry_raw": entry_raw,
                    "exit_raw": exit_raw,
                    "entry_time": "10:20",
                    "exit_label": "15:30",
                    "avg_volume_prior": 5_000_000.0,
                    "day_return": 0.01,
                    "rvol": 1.5,
                    "vwap": entry_raw,
                }
            )
        return pd.DataFrame(rows)

    def test_same_day_trade_and_fees(self) -> None:
        config = build_intraday_config({"capital": 1_000_000, "max_positions": 2, "slippage_pct": 0.0, "min_score": 0})
        result = simulate_intraday(self._panel(), {}, config)
        trades = result["trades"]
        self.assertEqual(len(trades), 2)
        by_ticker = {t["ticker"]: t for t in trades}
        a = by_ticker["AAAA"]
        self.assertEqual(a["entry_date"], "2026-03-02")
        self.assertEqual(a["exit_date"], "2026-03-02")
        self.assertEqual(a["entry_time"], "10:20")
        self.assertEqual(a["exit_time"], "15:30")
        self.assertEqual(a["exit_reason"], "close")
        self.assertEqual(a["shares"], 400)
        fees = config["fees"]
        buy_fee = 400 * 1000 * (fees["buy_commission"] + fees["levy"])
        sell_value = 400 * 1020
        sell_fee = fee_cost(sell_value, "sell", fees)
        expected = sell_value - sell_fee - (400 * 1000 + buy_fee)
        self.assertAlmostEqual(a["net_pnl"], round(expected, 2), places=2)
        self.assertLess(by_ticker["BBBB"]["net_pnl"], 0)

    def test_slippage_applied_on_both_sides(self) -> None:
        config = build_intraday_config({"capital": 1_000_000, "max_positions": 1, "slippage_pct": 0.002, "min_score": 0})
        panel = self._panel()
        panel = panel[panel["ticker"] == "AAAA"]
        result = simulate_intraday(panel, {}, config)
        trade = result["trades"][0]
        self.assertAlmostEqual(trade["entry_price"], round(1000 * 1.002, 2), places=2)
        self.assertAlmostEqual(trade["exit_price"], round(1020 * 0.998, 2), places=2)


if __name__ == "__main__":
    unittest.main()

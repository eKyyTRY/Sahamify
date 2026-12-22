from __future__ import annotations

import unittest
from datetime import date, datetime, timedelta, timezone

import pandas as pd

from worker.backtest import build_config, compute_features, fee_cost, regime_by_date, simulate


def _frame(closes: list[float], opens: list[float] | None = None, volumes: list[float] | None = None) -> pd.DataFrame:
    n = len(closes)
    opens = opens or closes
    volumes = volumes or [1_000_000] * n
    start = date(2026, 1, 5)
    ts = [
        datetime.combine(start + timedelta(days=i), datetime.min.time(), tzinfo=timezone.utc) - timedelta(hours=7)
        for i in range(n)
    ]
    rows = []
    for i in range(n):
        c = closes[i]
        o = opens[i]
        rows.append(
            {
                "ts": ts[i],
                "open": o,
                "high": max(o, c) * 1.01,
                "low": min(o, c) * 0.99,
                "close": c,
                "volume": volumes[i],
            }
        )
    return pd.DataFrame(rows)


class BacktestFeatureTests(unittest.TestCase):
    def test_future_bars_do_not_change_past_features(self) -> None:
        config = build_config()
        base = _frame([1000 + i for i in range(60)])
        altered = base.copy()
        altered.loc[50:, "close"] = 5000.0
        altered.loc[50:, "open"] = 5000.0
        f1 = compute_features(base, "TEST", config)
        f2 = compute_features(altered, "TEST", config)
        pd.testing.assert_series_equal(f1.loc[:49, "score"], f2.loc[:49, "score"])
        self.assertTrue((f1.loc[:49, "eligible"] == f2.loc[:49, "eligible"]).all())

    def test_ara_day_is_not_eligible(self) -> None:
        config = build_config({"min_avg_value": 0})
        closes = [1000.0] * 40 + [1150.0] + [1150.0] * 5
        frame = _frame(closes)
        features = compute_features(frame, "TEST", config)
        row = features[features["date"] == date(2026, 2, 14)]
        self.assertEqual(len(row), 1)
        self.assertFalse(bool(row["eligible"].iloc[0]))


class BacktestSimulationTests(unittest.TestCase):
    def _panel(self) -> pd.DataFrame:
        rows = []
        for ticker, entry_close, next_open in (("AAAA", 1000.0, 1020.0), ("BBBB", 2000.0, 1960.0)):
            for d, close in ((date(2026, 3, 2), entry_close), (date(2026, 3, 3), entry_close)):
                rows.append(
                    {
                        "date": d,
                        "ticker": ticker,
                        "open": close,
                        "high": close * 1.01,
                        "low": close * 0.99,
                        "close": close,
                        "volume": 5_000_000,
                        "score": 90.0,
                        "eligible": d == date(2026, 3, 2),
                        "next_date": date(2026, 3, 3) if d == date(2026, 3, 2) else pd.NaT,
                        "next_open": next_open if d == date(2026, 3, 2) else float("nan"),
                        "next_close": next_open if d == date(2026, 3, 2) else float("nan"),
                        "gap_days": 1.0,
                        "avg_volume_20": 5_000_000.0,
                        "day_return": 0.0,
                        "rvol": 1.5,
                        "rsi14": 60.0,
                        "atr14": close * 0.02,
                    }
                )
        return pd.DataFrame(rows)

    def test_entry_exit_and_fees_are_fee_aware(self) -> None:
        config = build_config({"capital": 1_000_000, "max_positions": 2, "slippage_pct": 0.0, "min_score": 0})
        result = simulate(self._panel(), {}, config)
        trades = result["trades"]
        self.assertEqual(len(trades), 2)
        by_ticker = {t["ticker"]: t for t in trades}
        # Lot dibulatkan ke bawah kelipatan 100 dan biaya ikut dihitung dalam batas slot 500.000.
        self.assertEqual(by_ticker["AAAA"]["shares"], 400)
        self.assertEqual(by_ticker["AAAA"]["exit_price"], 1020.0)
        fees = config["fees"]
        buy_fee = 400 * 1000 * (fees["buy_commission"] + fees["levy"])
        sell_value = 400 * 1020
        sell_fee = fee_cost(sell_value, "sell", fees)
        expected = sell_value - sell_fee - (400 * 1000 + buy_fee)
        self.assertAlmostEqual(by_ticker["AAAA"]["net_pnl"], round(expected, 2), places=2)
        self.assertGreater(by_ticker["BBBB"]["net_pnl"], -1000 * 1000)
        self.assertLess(by_ticker["BBBB"]["net_pnl"], 0)
        self.assertEqual(by_ticker["BBBB"]["exit_date"], "2026-03-03")

    def test_arb_open_exits_at_next_close(self) -> None:
        panel = self._panel()
        panel.loc[panel["ticker"] == "BBBB", "next_open"] = 1500.0
        panel.loc[panel["ticker"] == "BBBB", "next_close"] = 1800.0
        config = build_config({"capital": 1_000_000, "max_positions": 2, "slippage_pct": 0.0, "min_score": 0})
        result = simulate(panel, {}, config)
        trade = next(t for t in result["trades"] if t["ticker"] == "BBBB")
        self.assertEqual(trade["exit_reason"], "arb_close")
        self.assertEqual(trade["exit_price"], 1800.0)

    def test_walk_forward_split_is_chronological(self) -> None:
        config = build_config({"capital": 1_000_000, "max_positions": 1, "slippage_pct": 0.0, "min_score": 0, "train_ratio": 0.5})
        panel = self._panel()
        extra = panel[panel["ticker"] == "AAAA"].copy()
        extra["date"] = date(2026, 3, 4)
        extra["next_date"] = date(2026, 3, 5)
        extra["eligible"] = True
        last = panel[panel["ticker"] == "AAAA"].copy()
        last["date"] = date(2026, 3, 5)
        last["eligible"] = False
        panel = pd.concat([panel, extra, last], ignore_index=True)
        result = simulate(panel, {}, config)
        self.assertIsNotNone(result["split_date"])
        split = result["split_date"]
        self.assertEqual(split, "2026-03-04")
        is_trades = [t for t in result["trades"] if t["entry_date"] < split]
        oos_trades = [t for t in result["trades"] if t["entry_date"] >= split]
        self.assertEqual(result["metrics"]["in_sample"]["total_trades"], len(is_trades))
        self.assertEqual(result["metrics"]["out_of_sample"]["total_trades"], len(oos_trades))

    def test_regime_series_uses_only_past_closes(self) -> None:
        closes = [100.0 + i for i in range(80)]
        frame = _frame(closes)
        regimes = regime_by_date(frame)
        last_day = date(2026, 1, 5) + timedelta(days=79)
        self.assertEqual(regimes[last_day], "bullish")


if __name__ == "__main__":
    unittest.main()

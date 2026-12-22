from __future__ import annotations

import unittest

import numpy as np
import pandas as pd

from worker.indicators import (
    bollinger,
    compute_indicators,
    ema,
    macd,
    rsi,
    rvol_daily,
    rvol_intraday,
    support_resistance,
    vwap_intraday,
)
from worker.market import classify_regime


def _daily_frame(n: int = 80, start_price: float = 100.0, step: float = 1.0) -> pd.DataFrame:
    ts = pd.date_range("2026-01-01", periods=n, freq="D", tz="UTC")
    close = np.arange(n, dtype=float) * step + start_price
    volume = np.full(n, 1000, dtype=float)
    volume[-1] = 2000
    return pd.DataFrame(
        {
            "ts": ts,
            "open": close,
            "high": close + 1,
            "low": close - 1,
            "close": close,
            "adj_close": close,
            "volume": volume,
        }
    )


class IndicatorTests(unittest.TestCase):
    def test_ema_matches_manual_recursion(self) -> None:
        series = pd.Series([10.0, 12.0, 14.0])
        result = ema(series, 2)
        alpha = 2 / 3
        expected_last = alpha * 14.0 + (1 - alpha) * (alpha * 12.0 + (1 - alpha) * 10.0)
        self.assertAlmostEqual(float(result.iloc[-1]), expected_last, places=6)

    def test_rsi_bounds_and_direction(self) -> None:
        up = pd.Series(np.arange(1, 40, dtype=float))
        down = pd.Series(np.arange(40, 1, -1, dtype=float))
        rsi_up = rsi(up, 14).dropna()
        rsi_down = rsi(down, 14).dropna()
        self.assertGreater(float(rsi_up.iloc[-1]), 95)
        self.assertLess(float(rsi_down.iloc[-1]), 5)
        self.assertTrue(((rsi(up, 14).dropna() >= 0) & (rsi(up, 14).dropna() <= 100)).all())

    def test_macd_relation(self) -> None:
        series = pd.Series(np.linspace(100, 150, 60))
        line, signal, hist = macd(series)
        self.assertAlmostEqual(float((line - signal - hist).abs().max()), 0.0, places=9)

    def test_bollinger_mid_is_sma(self) -> None:
        series = pd.Series(np.linspace(10, 30, 30))
        upper, mid, lower = bollinger(series, 20)
        self.assertAlmostEqual(float(mid.iloc[-1]), float(series.tail(20).mean()), places=9)
        self.assertGreater(float(upper.iloc[-1]), float(mid.iloc[-1]))
        self.assertLess(float(lower.iloc[-1]), float(mid.iloc[-1]))

    def test_rvol_daily_excludes_current_day(self) -> None:
        frame = _daily_frame(40)
        frame.loc[frame.index[-1], "volume"] = 2000
        result = rvol_daily(frame["volume"], 20)
        self.assertAlmostEqual(float(result.iloc[-1]), 2.0, places=6)
        self.assertTrue(np.isnan(result.iloc[0]))

    def test_vwap_intraday_resets_daily(self) -> None:
        ts = pd.to_datetime(
            [
                "2026-01-02 09:00:00+07:00",
                "2026-01-02 09:05:00+07:00",
                "2026-01-03 09:00:00+07:00",
            ]
        ).tz_convert("UTC")
        frame = pd.DataFrame(
            {
                "ts": ts,
                "high": [10.0, 20.0, 30.0],
                "low": [10.0, 20.0, 30.0],
                "close": [10.0, 20.0, 30.0],
                "volume": [100.0, 100.0, 100.0],
            }
        )
        vwap = vwap_intraday(frame)
        self.assertAlmostEqual(float(vwap.iloc[0]), 10.0)
        self.assertAlmostEqual(float(vwap.iloc[1]), 15.0)
        self.assertAlmostEqual(float(vwap.iloc[2]), 30.0)

    def test_rvol_intraday_requires_prior_days(self) -> None:
        rows = []
        for day in ("2026-01-02", "2026-01-05", "2026-01-06"):
            for minute in (0, 5):
                rows.append(
                    {
                        "ts": pd.Timestamp(f"{day} 09:{minute:02d}:00+07:00").tz_convert("UTC"),
                        "volume": 100.0,
                    }
                )
        frame = pd.DataFrame(rows)
        frame.loc[frame.index[-1], "volume"] = 200.0
        result = rvol_intraday(frame, window=5)
        self.assertTrue(np.isnan(result.iloc[0]))
        self.assertGreater(float(result.iloc[-1]), 1.0)

    def test_support_resistance_finds_swings(self) -> None:
        close = [100, 102, 104, 120, 104, 100, 96, 90, 96, 100, 102, 105]
        ts = pd.date_range("2026-01-01", periods=len(close), freq="D", tz="UTC")
        frame = pd.DataFrame(
            {
                "ts": ts,
                "open": close,
                "high": [c + 1 for c in close],
                "low": [c - 1 for c in close],
                "close": close,
                "volume": [1000] * len(close),
            }
        )
        supports, resistances = support_resistance(frame, lookback=20, swing=2)
        self.assertTrue(any(abs(s - 89) <= 1.5 for s in supports))
        self.assertTrue(any(abs(r - 121) <= 1.5 for r in resistances))

    def test_compute_indicators_columns(self) -> None:
        frame = _daily_frame(60)
        out = compute_indicators(frame, "1d")
        for col in (
            "ema9",
            "ema20",
            "rsi7",
            "rsi14",
            "macd",
            "macd_signal",
            "macd_hist",
            "bb_upper",
            "bb_mid",
            "bb_lower",
            "atr14",
            "rvol",
            "volume_zscore",
            "support_json",
            "resistance_json",
        ):
            self.assertIn(col, out.columns)
        self.assertTrue(np.isnan(float(out["rvol"].iloc[0])))
        self.assertTrue(np.isfinite(float(out["atr14"].iloc[-1])))

    def test_classify_regime(self) -> None:
        rising = pd.Series(np.linspace(100, 200, 80))
        falling = pd.Series(np.linspace(200, 100, 80))
        self.assertEqual(classify_regime(rising)["regime"], "bullish")
        self.assertEqual(classify_regime(falling)["regime"], "bearish")
        self.assertIsNone(classify_regime(pd.Series([100.0, 101.0]))["regime"])


if __name__ == "__main__":
    unittest.main()

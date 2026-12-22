from __future__ import annotations

import unittest

from worker.scoring import category_for, score_stock


def _ctx(**overrides):
    base = {
        "close": 1050.0,
        "change_pct": 2.0,
        "ema9": 1040.0,
        "ema20": 1020.0,
        "rsi7": 62.0,
        "rsi14": 60.0,
        "macd_hist": 5.0,
        "bb_upper": 1100.0,
        "bb_mid": 1030.0,
        "bb_lower": 960.0,
        "atr14": 25.0,
        "rvol": 1.8,
        "volume_zscore": 1.5,
        "vwap": None,
        "supports": [1000.0],
        "resistances": [1120.0],
        "avg_value_20d": 20_000_000_000.0,
        "fundamentals": None,
        "status": "active",
        "tier": "core",
    }
    base.update(overrides)
    return base


class ScoringTests(unittest.TestCase):
    def test_category_thresholds(self) -> None:
        self.assertEqual(category_for(80), "strong_potential")
        self.assertEqual(category_for(79.9), "positive")
        self.assertEqual(category_for(65), "positive")
        self.assertEqual(category_for(50), "neutral")
        self.assertEqual(category_for(35), "weak")
        self.assertEqual(category_for(34.9), "high_risk")

    def test_weights_are_applied(self) -> None:
        result = score_stock(_ctx())
        expected = (
            0.55 * result["technical_score"]
            + 0.30 * result["volume_liquidity_score"]
            + 0.15 * result["fundamental_score"]
            + 0.0 * result["ml_score"]
        )
        self.assertAlmostEqual(result["score"], round(expected, 2), places=1)
        self.assertTrue(result["eligible"])
        self.assertEqual(result["excluded_reasons"], [])

    def test_missing_fundamentals_neutral_and_flagged(self) -> None:
        result = score_stock(_ctx())
        self.assertEqual(result["fundamental_score"], 50.0)
        self.assertIn("fundamental_incomplete", result["breakdown"]["flags"])
        self.assertIn("ml_disabled", result["breakdown"]["flags"])

    def test_liquidity_gate_excludes(self) -> None:
        result = score_stock(_ctx(avg_value_20d=500_000_000.0))
        self.assertFalse(result["eligible"])
        self.assertTrue(any("likuiditas" in r for r in result["excluded_reasons"]))

    def test_ara_warning_excludes(self) -> None:
        result = score_stock(_ctx(change_pct=15.0))
        self.assertFalse(result["eligible"])
        self.assertTrue(any("ARA" in r for r in result["excluded_reasons"]))

    def test_strong_setup_scores_higher_than_weak_setup(self) -> None:
        strong = score_stock(_ctx())
        weak = score_stock(
            _ctx(
                close=900.0,
                change_pct=-3.0,
                ema9=950.0,
                ema20=980.0,
                rsi7=25.0,
                rsi14=28.0,
                macd_hist=-8.0,
                bb_upper=1000.0,
                bb_mid=950.0,
                bb_lower=900.0,
                rvol=0.5,
                volume_zscore=-1.5,
                resistances=[1050.0],
                supports=[],
                avg_value_20d=6_000_000_000.0,
            )
        )
        self.assertGreater(strong["score"], weak["score"])
        self.assertIn(weak["category"], ("weak", "high_risk", "neutral"))


if __name__ == "__main__":
    unittest.main()

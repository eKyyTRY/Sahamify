from __future__ import annotations

import unittest

import pandas as pd

from worker.validate import validate_ohlcv


def _frame() -> pd.DataFrame:
    ts = pd.date_range("2026-01-01", periods=5, freq="D", tz="UTC")
    close = [100.0, 102.0, 101.0, 103.0, 104.0]
    return pd.DataFrame(
        {
            "ts": ts,
            "open": close,
            "high": [c + 1 for c in close],
            "low": [c - 1 for c in close],
            "close": close,
            "adj_close": close,
            "volume": [1000, 1100, 900, 1200, 1300],
        }
    )


class ValidateTests(unittest.TestCase):
    def test_clean_frame_all_valid(self) -> None:
        valid, invalid = validate_ohlcv(_frame())
        self.assertEqual(len(valid), 5)
        self.assertEqual(len(invalid), 0)

    def test_invalid_rows_are_quarantined(self) -> None:
        frame = _frame()
        frame.loc[1, "high"] = 50.0
        frame.loc[2, "volume"] = 0
        frame.loc[3, "open"] = 400.0
        frame.loc[3, "high"] = 401.0
        frame.loc[3, "low"] = 399.0
        frame.loc[3, "close"] = 400.0
        frame.loc[4, "low"] = 0
        valid, invalid = validate_ohlcv(frame)
        self.assertEqual(len(valid), 1)
        self.assertEqual(len(invalid), 4)
        reasons = set(invalid["invalid_reason"])
        self.assertIn("high lebih rendah dari low", reasons)
        self.assertIn("volume nol", reasons)
        self.assertIn("gap ekstrem", reasons)
        self.assertIn("harga tidak positif", reasons)

    def test_duplicate_timestamp_flagged(self) -> None:
        frame = _frame()
        dup = frame.iloc[[0]].copy()
        frame = pd.concat([frame, dup], ignore_index=True)
        valid, invalid = validate_ohlcv(frame)
        self.assertEqual(len(valid), 5)
        self.assertIn("timestamp duplikat", set(invalid["invalid_reason"]))


if __name__ == "__main__":
    unittest.main()

from __future__ import annotations

import math
from typing import Any

import pandas as pd

from worker.indicators import ema


def clean_value(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if hasattr(value, "item"):
        value = value.item()
        if isinstance(value, float) and not math.isfinite(value):
            return None
    return value


def classify_regime(closes: pd.Series) -> dict[str, Any]:
    if len(closes) < 60:
        return {"regime": None, "ema50": None, "return_60d": None}
    ema50 = ema(closes, 50)
    latest = float(closes.iloc[-1])
    ema_latest = float(ema50.iloc[-1])
    base = float(closes.iloc[-61])
    ret60 = latest / base - 1 if base else None
    if ret60 is None:
        return {"regime": None, "ema50": clean_value(ema_latest), "return_60d": None}
    if latest > ema_latest and ret60 > 0:
        regime = "bullish"
    elif latest < ema_latest and ret60 < 0:
        regime = "bearish"
    else:
        regime = "sideways"
    return {"regime": regime, "ema50": clean_value(ema_latest), "return_60d": clean_value(ret60)}

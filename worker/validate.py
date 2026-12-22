from __future__ import annotations

import numpy as np
import pandas as pd

REQUIRED = ["ts", "open", "high", "low", "close", "volume"]
MAX_GAP = 0.5


def validate_ohlcv(frame: pd.DataFrame, allow_zero_volume: bool = False) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Pisahkan bar valid dan tidak valid. Bar tidak valid dikarantina, bukan dihapus.

    allow_zero_volume=True dipakai untuk indeks (mis. ^JKSE) yang di Yahoo selalu bervolume 0.
    """
    if frame.empty:
        empty = frame.copy()
        return empty, empty

    df = frame.sort_values("ts").reset_index(drop=True).copy()
    reasons: list[str | None] = [None] * len(df)

    dup = df.duplicated(subset=["ts"], keep="first")
    for idx in df.index[dup]:
        reasons[idx] = "timestamp duplikat"

    for idx, row in df.iterrows():
        if reasons[idx] is not None:
            continue
        if any(pd.isna(row[c]) for c in ("open", "high", "low", "close", "volume")):
            reasons[idx] = "nilai kosong"
            continue
        if min(row["open"], row["high"], row["low"], row["close"]) <= 0:
            reasons[idx] = "harga tidak positif"
            continue
        if row["high"] < row["low"]:
            reasons[idx] = "high lebih rendah dari low"
            continue
        if row["high"] < max(row["open"], row["close"]) or row["low"] > min(row["open"], row["close"]):
            reasons[idx] = "harga tidak konsisten dengan high/low"
            continue
        if row["volume"] < 0:
            reasons[idx] = "volume negatif"
            continue
        if row["volume"] == 0 and not allow_zero_volume:
            reasons[idx] = "volume nol"
            continue

    df["invalid_reason"] = reasons
    df["is_valid"] = df["invalid_reason"].isna()

    prev_close = df["close"].shift(1)
    gap = (df["close"] / prev_close - 1).abs()
    gap_mask = df["is_valid"] & gap.gt(MAX_GAP) & prev_close.notna()
    df.loc[gap_mask, "invalid_reason"] = "gap ekstrem"
    df.loc[gap_mask, "is_valid"] = False

    valid = df[df["is_valid"]].drop(columns=["is_valid", "invalid_reason"]).reset_index(drop=True)
    invalid = df[~df["is_valid"]].copy()
    valid.attrs.update(frame.attrs)
    invalid.attrs.update(frame.attrs)
    return valid, invalid


def finite_or_none(value: object) -> float | None:
    if value is None:
        return None
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    if not np.isfinite(num):
        return None
    return num

from __future__ import annotations

from typing import Any

DEFAULT_CONFIG: dict[str, Any] = {
    "weights": {"technical": 0.55, "volume_liquidity": 0.30, "fundamental": 0.15, "ml": 0.0},
    "params": {
        "ml_enabled": False,
        "min_price": 100,
        "min_avg_value_core": 5_000_000_000,
        "min_avg_value_extended": 1_000_000_000,
        "ara_warning_pct": 14.5,
    },
}


def clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, value))


def category_for(score: float) -> str:
    if score >= 80:
        return "strong_potential"
    if score >= 65:
        return "positive"
    if score >= 50:
        return "neutral"
    if score >= 35:
        return "weak"
    return "high_risk"


def _rsi_score(value: float | None) -> float:
    if value is None:
        return 50.0
    if 50 <= value <= 70:
        return 100.0
    if 45 <= value < 50 or 70 < value <= 75:
        return 70.0
    if 35 <= value < 45 or 75 < value <= 80:
        return 40.0
    if 30 <= value < 35:
        return 25.0
    return 10.0


def technical_score(ctx: dict[str, Any]) -> tuple[float, dict[str, float]]:
    close = ctx.get("close")
    ema9 = ctx.get("ema9")
    ema20 = ctx.get("ema20")

    trend_parts: list[float] = []
    if close is not None and ema9 is not None:
        trend_parts.append(100.0 if close > ema9 else 30.0)
    if ema9 is not None and ema20 is not None:
        trend_parts.append(100.0 if ema9 > ema20 else 30.0)
    if close is not None and ema20 is not None:
        trend_parts.append(100.0 if close > ema20 else 30.0)
    trend = sum(trend_parts) / len(trend_parts) if trend_parts else 50.0

    macd_hist = ctx.get("macd_hist")
    momentum = (
        0.5 * _rsi_score(ctx.get("rsi14"))
        + 0.3 * _rsi_score(ctx.get("rsi7"))
        + 0.2 * (100.0 if (macd_hist is not None and macd_hist > 0) else 30.0)
    )

    upper = ctx.get("bb_upper")
    mid = ctx.get("bb_mid")
    lower = ctx.get("bb_lower")
    if close is not None and upper is not None and lower is not None and upper > lower:
        percent_b = (close - lower) / (upper - lower)
        if 0.4 <= percent_b <= 0.85:
            band_position = 90.0
        elif 0.2 <= percent_b < 0.4 or 0.85 < percent_b <= 0.95:
            band_position = 60.0
        elif percent_b > 0.95:
            band_position = 30.0
        else:
            band_position = 25.0
    else:
        band_position = 50.0

    resistances = ctx.get("resistances") or []
    if resistances and close:
        upside = (min(resistances) - close) / close
        room = 90.0 if upside >= 0.02 else (65.0 if upside >= 0.01 else 35.0)
    else:
        room = 50.0

    position = 0.5 * band_position + 0.5 * room
    score = clamp(0.4 * trend + 0.3 * momentum + 0.3 * position)
    return score, {"trend": round(trend, 2), "momentum": round(momentum, 2), "position": round(position, 2)}


def volume_liquidity_score(ctx: dict[str, Any], params: dict[str, Any]) -> tuple[float, dict[str, float]]:
    rvol = ctx.get("rvol")
    if rvol is None:
        rvol_s = 50.0
    elif rvol >= 2.0:
        rvol_s = 100.0
    elif rvol >= 1.5:
        rvol_s = 85.0
    elif rvol >= 1.2:
        rvol_s = 70.0
    elif rvol >= 1.0:
        rvol_s = 55.0
    elif rvol >= 0.7:
        rvol_s = 35.0
    else:
        rvol_s = 15.0

    avg_value = ctx.get("avg_value_20d") or 0.0
    if avg_value >= 50_000_000_000:
        liquidity = 100.0
    elif avg_value >= 20_000_000_000:
        liquidity = 85.0
    elif avg_value >= 10_000_000_000:
        liquidity = 70.0
    elif avg_value >= 5_000_000_000:
        liquidity = 55.0
    elif avg_value >= 1_000_000_000:
        liquidity = 30.0
    else:
        liquidity = 10.0

    z = ctx.get("volume_zscore")
    if z is None:
        volume_trend = 50.0
    elif z >= 2.0:
        volume_trend = 90.0
    elif z >= 1.0:
        volume_trend = 75.0
    elif z >= 0.0:
        volume_trend = 60.0
    elif z >= -1.0:
        volume_trend = 45.0
    else:
        volume_trend = 25.0

    score = clamp(0.4 * rvol_s + 0.35 * liquidity + 0.25 * volume_trend)
    return score, {"rvol": round(rvol_s, 2), "liquidity": round(liquidity, 2), "volume_trend": round(volume_trend, 2)}


def _band_score(value: float | None, bands: list[tuple[float | None, float | None, float]]) -> float | None:
    if value is None:
        return None
    for low, high, score in bands:
        if (low is None or value >= low) and (high is None or value < high):
            return score
    return bands[-1][2]


def fundamental_score(fundamentals: dict[str, Any] | None) -> tuple[float, bool]:
    if not fundamentals:
        return 50.0, True
    parts: list[float] = []
    per = _band_score(fundamentals.get("per"), [(0.0001, 15, 100.0), (15, 25, 75.0), (25, 40, 50.0), (40, None, 25.0)])
    if per is not None:
        parts.append(per)
    pbv = _band_score(fundamentals.get("pbv"), [(0, 1, 100.0), (1, 3, 75.0), (3, 6, 45.0), (6, None, 20.0)])
    if pbv is not None:
        parts.append(pbv)
    roe = _band_score(fundamentals.get("roe"), [(20, None, 100.0), (10, 20, 70.0), (0, 10, 40.0), (None, 0, 10.0)])
    if roe is not None:
        parts.append(roe)
    der = _band_score(fundamentals.get("der"), [(None, 0.5, 100.0), (0.5, 1.0, 75.0), (1.0, 2.0, 45.0), (2.0, None, 20.0)])
    if der is not None:
        parts.append(der)
    if not parts:
        return 50.0, True
    return sum(parts) / len(parts), len(parts) < 3


def score_stock(ctx: dict[str, Any], config: dict[str, Any] | None = None) -> dict[str, Any]:
    cfg = config or DEFAULT_CONFIG
    weights = {**DEFAULT_CONFIG["weights"], **cfg.get("weights", {})}
    params = {**DEFAULT_CONFIG["params"], **cfg.get("params", {})}

    tech, tech_parts = technical_score(ctx)
    vol, vol_parts = volume_liquidity_score(ctx, params)
    fund, fundamental_incomplete = fundamental_score(ctx.get("fundamentals"))
    ml_score = 0.0

    total = clamp(
        weights["technical"] * tech
        + weights["volume_liquidity"] * vol
        + weights["fundamental"] * fund
        + weights["ml"] * ml_score
    )

    reasons: list[str] = []
    flags: list[str] = []
    status = ctx.get("status", "active")
    tier = ctx.get("tier", "core")
    close = ctx.get("close")
    avg_value = ctx.get("avg_value_20d") or 0.0
    change_pct = ctx.get("change_pct")

    if status != "active":
        reasons.append(f"Status saham {status}")
    if tier not in ("core", "extended"):
        reasons.append("Bukan saham trading")
    if close is None or close < params["min_price"]:
        reasons.append("Harga di bawah batas minimum")
    threshold = params["min_avg_value_core"] if tier == "core" else params["min_avg_value_extended"]
    if avg_value < threshold:
        reasons.append("Nilai transaksi rata-rata di bawah ambang likuiditas")
    if change_pct is not None and change_pct >= params["ara_warning_pct"]:
        reasons.append("Harga naik mendekati atau mencapai batas ARA")

    if fundamental_incomplete:
        flags.append("fundamental_incomplete")
    if not params.get("ml_enabled", False):
        flags.append("ml_disabled")

    rsi7 = ctx.get("rsi7")
    upper, lower = ctx.get("bb_upper"), ctx.get("bb_lower")
    if (rsi7 is not None and rsi7 > 80) or (
        close is not None and upper is not None and lower is not None and upper > lower and close > lower + 0.95 * (upper - lower)
    ):
        flags.append("overextended")
    if ctx.get("rvol") is not None and ctx["rvol"] < 1.0:
        flags.append("rvol_below_average")

    return {
        "score": round(total, 2),
        "category": category_for(total),
        "technical_score": round(tech, 2),
        "volume_liquidity_score": round(vol, 2),
        "fundamental_score": round(fund, 2),
        "ml_score": round(ml_score, 2),
        "eligible": len(reasons) == 0,
        "excluded_reasons": reasons,
        "breakdown": {
            "technical": {"score": round(tech, 2), "components": tech_parts},
            "volume_liquidity": {"score": round(vol, 2), "components": vol_parts},
            "fundamental": {"score": round(fund, 2), "incomplete": fundamental_incomplete},
            "ml": {"score": round(ml_score, 2), "enabled": bool(params.get("ml_enabled", False)), "reason": "Model belum lolos gate validasi"},
            "flags": flags,
            "metrics": {
                "close": close,
                "change_pct": change_pct,
                "rvol": ctx.get("rvol"),
                "volume_zscore": ctx.get("volume_zscore"),
                "rsi7": ctx.get("rsi7"),
                "rsi14": ctx.get("rsi14"),
                "ema9": ctx.get("ema9"),
                "ema20": ctx.get("ema20"),
                "macd_hist": ctx.get("macd_hist"),
                "atr14": ctx.get("atr14"),
                "bb_upper": ctx.get("bb_upper"),
                "bb_mid": ctx.get("bb_mid"),
                "bb_lower": ctx.get("bb_lower"),
                "vwap": ctx.get("vwap"),
                "avg_value_20d": avg_value,
                "supports": ctx.get("supports") or [],
                "resistances": ctx.get("resistances") or [],
            },
        },
    }

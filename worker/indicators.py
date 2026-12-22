from __future__ import annotations

import numpy as np
import pandas as pd


def ema(series: pd.Series, span: int) -> pd.Series:
    return series.ewm(span=span, adjust=False).mean()


def rsi(series: pd.Series, period: int = 14) -> pd.Series:
    delta = series.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    avg_gain = gain.ewm(alpha=1 / period, adjust=False, min_periods=period).mean()
    avg_loss = loss.ewm(alpha=1 / period, adjust=False, min_periods=period).mean()
    rs = avg_gain / avg_loss.replace(0, np.nan)
    out = 100 - (100 / (1 + rs))
    out = out.where(avg_loss != 0, 100.0)
    out = out.where(~((avg_gain == 0) & (avg_loss == 0)), 50.0)
    return out


def macd(series: pd.Series, fast: int = 12, slow: int = 26, signal: int = 9) -> tuple[pd.Series, pd.Series, pd.Series]:
    line = ema(series, fast) - ema(series, slow)
    signal_line = ema(line, signal)
    hist = line - signal_line
    return line, signal_line, hist


def bollinger(series: pd.Series, period: int = 20, num_std: float = 2.0) -> tuple[pd.Series, pd.Series, pd.Series]:
    mid = series.rolling(period, min_periods=period).mean()
    std = series.rolling(period, min_periods=period).std(ddof=0)
    return mid + num_std * std, mid, mid - num_std * std


def atr(frame: pd.DataFrame, period: int = 14) -> pd.Series:
    prev_close = frame["close"].shift(1)
    tr = pd.concat(
        [
            frame["high"] - frame["low"],
            (frame["high"] - prev_close).abs(),
            (frame["low"] - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    return tr.ewm(alpha=1 / period, adjust=False, min_periods=period).mean()


def _local_dates(ts: pd.Series) -> pd.Series:
    local = ts.dt.tz_convert("Asia/Jakarta") if ts.dt.tz is not None else ts.dt.tz_localize("UTC").dt.tz_convert("Asia/Jakarta")
    return pd.Series(local.dt.date.values, index=ts.index)


def vwap_intraday(frame: pd.DataFrame) -> pd.Series:
    day = _local_dates(frame["ts"])
    typical = (frame["high"] + frame["low"] + frame["close"]) / 3
    pv = (typical * frame["volume"]).groupby(day).cumsum()
    vol = frame["volume"].groupby(day).cumsum()
    return pv / vol.replace(0, np.nan)


def rvol_daily(volume: pd.Series, window: int = 20) -> pd.Series:
    prior_avg = volume.shift(1).rolling(window, min_periods=window).mean()
    return volume / prior_avg.replace(0, np.nan)


def volume_zscore(volume: pd.Series, window: int = 20) -> pd.Series:
    prior = volume.shift(1)
    mean = prior.rolling(window, min_periods=window).mean()
    std = prior.rolling(window, min_periods=window).std(ddof=0)
    return (volume - mean) / std.replace(0, np.nan)


def rvol_intraday(frame: pd.DataFrame, window: int = 5) -> pd.Series:
    day = _local_dates(frame["ts"])
    bar_idx = frame.groupby(day).cumcount()
    cum = frame["volume"].groupby(day).cumsum()
    tmp = pd.DataFrame({"day": day.values, "bar": bar_idx.values, "cum": cum.values})
    pivot = tmp.pivot_table(index="bar", columns="day", values="cum", aggfunc="last")
    prior_avg = pivot.shift(axis=1).T.rolling(window, min_periods=2).mean().T
    lookup: dict[tuple[object, int], float] = {}
    for j, d in enumerate(pivot.columns):
        col = prior_avg.iloc[:, j]
        for bar, val in col.items():
            lookup[(d, bar)] = val
    base = pd.Series([lookup.get((d, b), np.nan) for d, b in zip(day.values, bar_idx.values)], index=frame.index)
    return cum / base.replace(0, np.nan)


def support_resistance(
    frame: pd.DataFrame,
    lookback: int = 20,
    swing: int = 2,
    max_levels: int = 2,
) -> tuple[list[float], list[float]]:
    recent = frame.tail(max(lookback * 2, 40)).reset_index(drop=True)
    if len(recent) < swing * 2 + 3:
        return [], []
    highs = recent["high"].to_numpy(dtype=float)
    lows = recent["low"].to_numpy(dtype=float)
    close = float(recent["close"].iloc[-1])
    swing_highs: list[float] = []
    swing_lows: list[float] = []
    n = len(recent)
    for i in range(swing, n - swing):
        if highs[i] == highs[i - swing : i + swing + 1].max():
            swing_highs.append(float(highs[i]))
        if lows[i] == lows[i - swing : i + swing + 1].min():
            swing_lows.append(float(lows[i]))

    resistances = sorted({h for h in swing_highs if h > close})[:max_levels]
    supports = sorted({l for l in swing_lows if l < close}, reverse=True)[:max_levels]
    return supports, resistances


def compute_indicators(
    frame: pd.DataFrame,
    interval: str,
    rvol_window: int = 20,
    sr_lookback: int = 20,
) -> pd.DataFrame:
    out = pd.DataFrame({"ts": frame["ts"]})
    close = frame["close"]

    out["ema9"] = ema(close, 9)
    out["ema20"] = ema(close, 20)
    out["rsi7"] = rsi(close, 7)
    out["rsi14"] = rsi(close, 14)
    line, signal_line, hist = macd(close)
    out["macd"] = line
    out["macd_signal"] = signal_line
    out["macd_hist"] = hist
    upper, mid, lower = bollinger(close)
    out["bb_upper"] = upper
    out["bb_mid"] = mid
    out["bb_lower"] = lower
    out["atr14"] = atr(frame, 14)

    if interval == "1d":
        out["vwap"] = np.nan
        out["rvol"] = rvol_daily(frame["volume"], rvol_window)
    else:
        out["vwap"] = vwap_intraday(frame)
        out["rvol"] = rvol_intraday(frame, window=5)

    out["volume_zscore"] = volume_zscore(frame["volume"], rvol_window)

    supports, resistances = support_resistance(frame, sr_lookback)
    out["support_json"] = pd.Series([None] * len(out), dtype="object")
    out["resistance_json"] = pd.Series([None] * len(out), dtype="object")
    if len(out) > 0:
        out.at[out.index[-1], "support_json"] = supports
        out.at[out.index[-1], "resistance_json"] = resistances
    return out

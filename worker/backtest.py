"""Backtest Mode B: beli sore (penutupan t), jual pagi berikutnya (pembukaan t+1).

Semua fitur dihitung hanya dari data sampai penutupan t (tanpa look-ahead).
Eksekusi memakai slippage di kedua sisi, biaya komisi + levy + pajak, pembulatan lot 100,
batas kapasitas 5% volume rata-rata, dan aturan ARA/ARB sederhana.
"""

from __future__ import annotations

import copy
import math
from typing import Any

import numpy as np
import pandas as pd

from worker.indicators import atr, ema, rsi, rvol_intraday

DEFAULT_CONFIG: dict[str, Any] = {
    "strategy": "overnight_close_to_open",
    "mode": "afternoon_buy_next_morning_sell",
    "label": "Beli di penutupan (sore) t, jual di pembukaan (pagi) t+1",
    "fees": {
        "buy_commission": 0.0015,
        "sell_commission": 0.0025,
        "levy": 0.00043,
        "sales_tax": 0.001,
    },
    "slippage_pct": 0.002,
    "capital": 10_000_000,
    "max_positions": 3,
    "min_score": 50,
    "min_price": 100,
    "min_avg_value": 1_000_000_000,
    "min_history": 30,
    "ara_pct": 14.5,
    "arb_pct": 14.5,
    "max_volume_participation": 0.05,
    "max_gap_days": 7,
    "train_ratio": 0.7,
    "min_trades_significant": 30,
    "max_ticker_profit_share": 0.40,
    "min_profitable_tickers": 5,
    "min_profit_factor": 1.3,
    "max_drawdown_pct": 15.0,
}


def build_config(overrides: dict[str, Any] | None = None) -> dict[str, Any]:
    config = copy.deepcopy(DEFAULT_CONFIG)
    if not overrides:
        return config
    for key, value in overrides.items():
        if value is None:
            continue
        if key == "fees" and isinstance(value, dict):
            config["fees"].update({k: v for k, v in value.items() if v is not None})
        else:
            config[key] = value
    return config


def fee_cost(value: float, side: str, fees: dict[str, float]) -> float:
    if side == "buy":
        return value * (fees["buy_commission"] + fees["levy"])
    if side == "sell":
        return value * (fees["sell_commission"] + fees["levy"] + fees["sales_tax"])
    raise ValueError(f"Sisi transaksi tidak dikenal: {side}")


def compute_features(frame: pd.DataFrame, ticker: str, config: dict[str, Any]) -> pd.DataFrame:
    """Hitung fitur kausal per saham. Baris t hanya memakai data <= t, kecuali kolom next_* untuk eksekusi."""
    df = frame.sort_values("ts").reset_index(drop=True).copy()
    if df.empty:
        return pd.DataFrame()

    df["date"] = pd.to_datetime(df["ts"], utc=True).dt.tz_convert("Asia/Jakarta").dt.date
    for col in ("open", "high", "low", "close", "volume"):
        df[col] = pd.to_numeric(df[col], errors="coerce")

    close = df["close"]
    volume = df["volume"]
    df["ticker"] = ticker
    df["bar_index"] = np.arange(len(df))
    df["ema9"] = ema(close, 9)
    df["ema20"] = ema(close, 20)
    df["rsi14"] = rsi(close, 14)
    df["atr14"] = atr(df, 14)
    df["rvol"] = volume / volume.shift(1).rolling(20, min_periods=20).mean().replace(0, np.nan)
    prior = volume.shift(1)
    vmean = prior.rolling(20, min_periods=20).mean()
    vstd = prior.rolling(20, min_periods=20).std(ddof=0)
    df["volume_zscore"] = (volume - vmean) / vstd.replace(0, np.nan)
    df["ret5"] = close / close.shift(5) - 1
    df["avg_value_20"] = (close * volume).rolling(20, min_periods=20).mean()
    df["avg_volume_20"] = volume.rolling(20, min_periods=20).mean()
    df["day_return"] = close / close.shift(1) - 1
    hl_range = (df["high"] - df["low"]).replace(0, np.nan)
    df["range_pos"] = ((close - df["low"]) / hl_range).fillna(0.5)

    # Kolom eksekusi: bar berikutnya milik saham yang sama.
    df["next_date"] = df["date"].shift(-1)
    df["next_open"] = df["open"].shift(-1)
    df["next_close"] = close.shift(-1)
    df["gap_days"] = (pd.to_datetime(df["next_date"]) - pd.to_datetime(df["date"])).dt.days

    score = pd.Series(0.0, index=df.index)
    ema9, ema20 = df["ema9"], df["ema20"]
    score += np.where(close > ema9, 10.0, 0.0)
    score += np.where(ema9 > ema20, 10.0, 0.0)
    ret5 = df["ret5"]
    score += np.select(
        [(ret5 > 0) & (ret5 <= 0.15), ret5 > 0.15],
        [10.0, 4.0],
        default=0.0,
    )
    rsi14 = df["rsi14"]
    score += np.select(
        [
            (rsi14 >= 50) & (rsi14 <= 70),
            ((rsi14 >= 45) & (rsi14 < 50)) | ((rsi14 > 70) & (rsi14 <= 75)),
        ],
        [15.0, 8.0],
        default=0.0,
    )
    score += np.select([df["range_pos"] >= 0.7, df["range_pos"] >= 0.5], [12.0, 6.0], default=0.0)
    score += np.where(close > df["open"], 8.0, 0.0)
    rvol = df["rvol"]
    score += np.select(
        [rvol >= 2.0, rvol >= 1.5, rvol >= 1.2, rvol >= 1.0],
        [15.0, 11.0, 7.0, 3.0],
        default=0.0,
    )
    vz = df["volume_zscore"]
    score += np.select([vz >= 2.0, vz >= 1.0, vz >= 0.0], [10.0, 6.0, 2.0], default=0.0)
    atr_pct = df["atr14"] / close
    score += np.select(
        [
            (atr_pct >= 0.01) & (atr_pct <= 0.05),
            ((atr_pct >= 0.005) & (atr_pct < 0.01)) | ((atr_pct > 0.05) & (atr_pct <= 0.08)),
        ],
        [10.0, 5.0],
        default=0.0,
    )
    df["score"] = score.clip(lower=0.0, upper=100.0)

    df["eligible"] = (
        (df["bar_index"] >= int(config["min_history"]))
        & (close >= float(config["min_price"]))
        & (df["avg_value_20"] >= float(config["min_avg_value"]))
        & (df["day_return"] < float(config["ara_pct"]) / 100.0)
        & df["next_date"].notna()
        & df["next_open"].notna()
        & df["next_close"].notna()
        & (df["gap_days"] <= int(config["max_gap_days"]))
        & df["rvol"].notna()
        & df["rsi14"].notna()
        & df["atr14"].notna()
    )
    return df[
        [
            "date",
            "ticker",
            "open",
            "high",
            "low",
            "close",
            "volume",
            "score",
            "eligible",
            "next_date",
            "next_open",
            "next_close",
            "gap_days",
            "avg_volume_20",
            "day_return",
            "rvol",
            "rsi14",
            "atr14",
        ]
    ]


def regime_by_date(index_frame: pd.DataFrame) -> dict[Any, str]:
    """Regime IHSG per tanggal, hanya memakai data sampai tanggal tersebut."""
    if index_frame.empty:
        return {}
    df = index_frame.sort_values("ts").reset_index(drop=True)
    closes = pd.to_numeric(df["close"], errors="coerce")
    dates = pd.to_datetime(df["ts"], utc=True).dt.tz_convert("Asia/Jakarta").dt.date
    ema50 = ema(closes, 50)
    ret60 = closes / closes.shift(60) - 1
    out: dict[Any, str] = {}
    for i in range(len(df)):
        if i < 60 or pd.isna(ema50.iloc[i]) or pd.isna(ret60.iloc[i]):
            continue
        c = float(closes.iloc[i])
        if c > float(ema50.iloc[i]) and float(ret60.iloc[i]) > 0:
            out[dates.iloc[i]] = "bullish"
        elif c < float(ema50.iloc[i]) and float(ret60.iloc[i]) < 0:
            out[dates.iloc[i]] = "bearish"
        else:
            out[dates.iloc[i]] = "sideways"
    return out


def _trade_metrics(trades: list[dict[str, Any]]) -> dict[str, Any]:
    total = len(trades)
    pnls = [float(t["net_pnl"]) for t in trades]
    wins = [p for p in pnls if p > 0]
    losses = [p for p in pnls if p < 0]
    gross_profit = sum(wins)
    gross_loss = abs(sum(losses))
    if not total:
        pf: float | None = None
    elif gross_loss > 0:
        pf = gross_profit / gross_loss
    else:
        pf = None
    return {
        "total_trades": total,
        "wins": len(wins),
        "losses": len(losses),
        "win_rate_pct": round(len(wins) / total * 100, 2) if total else None,
        "avg_profit": round(gross_profit / len(wins), 2) if wins else None,
        "avg_loss": round(sum(losses) / len(losses), 2) if losses else None,
        "profit_factor": round(pf, 3) if pf is not None else None,
        "has_losses": gross_loss > 0,
        "gross_profit": round(gross_profit, 2),
        "gross_loss": round(gross_loss, 2),
        "net_pnl": round(sum(pnls), 2),
        "total_fees": round(sum(float(t["buy_fee"]) + float(t["sell_fee"]) for t in trades), 2),
        "avg_return_pct": round(float(np.mean([t["return_pct"] for t in trades])), 4) if total else None,
    }


def _equity_metrics(equity: list[dict[str, Any]], initial_equity: float, trades: list[dict[str, Any]]) -> dict[str, Any]:
    out = _trade_metrics(trades)
    if equity:
        values = [float(p["equity"]) for p in equity]
        final = values[-1]
        peak = initial_equity
        max_dd = 0.0
        for v in values:
            peak = max(peak, v)
            if peak > 0:
                max_dd = max(max_dd, (peak - v) / peak * 100)
        series = pd.Series(values)
        returns = series.pct_change().dropna()
        sharpe = None
        if len(returns) >= 2 and float(returns.std(ddof=0)) > 0:
            sharpe = float(returns.mean() / returns.std(ddof=0) * math.sqrt(252))
        out.update(
            {
                "initial_equity": round(initial_equity, 2),
                "final_equity": round(final, 2),
                "net_return_pct": round((final / initial_equity - 1) * 100, 3) if initial_equity else None,
                "max_drawdown_pct": round(max_dd, 3),
                "sharpe": round(sharpe, 3) if sharpe is not None else None,
                "trading_days": len(values),
            }
        )
    else:
        out.update(
            {
                "initial_equity": round(initial_equity, 2),
                "final_equity": round(initial_equity, 2),
                "net_return_pct": 0.0,
                "max_drawdown_pct": 0.0,
                "sharpe": None,
                "trading_days": 0,
            }
        )
    return out


def _regime_metrics(trades: list[dict[str, Any]]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for regime in ("bullish", "bearish", "sideways", "unknown"):
        subset = [t for t in trades if t["regime"] == regime]
        if subset:
            m = _trade_metrics(subset)
            out[regime] = {
                "total_trades": m["total_trades"],
                "win_rate_pct": m["win_rate_pct"],
                "profit_factor": m["profit_factor"],
                "net_pnl": m["net_pnl"],
                "avg_return_pct": m["avg_return_pct"],
            }
    return out


def _concentration(trades: list[dict[str, Any]]) -> dict[str, Any]:
    by_ticker: dict[str, float] = {}
    for t in trades:
        by_ticker[t["ticker"]] = by_ticker.get(t["ticker"], 0.0) + float(t["net_pnl"])
    positive = {k: v for k, v in by_ticker.items() if v > 0}
    total_positive = sum(positive.values())
    top_ticker = max(positive, key=positive.get) if positive else None
    top_share = positive[top_ticker] / total_positive if positive and total_positive > 0 else None
    top5 = sorted(positive.values(), reverse=True)[:5]
    return {
        "distinct_tickers": len(by_ticker),
        "profitable_tickers": len(positive),
        "top_ticker": top_ticker,
        "top_ticker_profit_share": round(top_share, 4) if top_share is not None else None,
        "top5_profit_share": round(sum(top5) / total_positive, 4) if total_positive > 0 else None,
    }


def _build_gates(
    oos_metrics: dict[str, Any],
    oos_trades: list[dict[str, Any]],
    per_regime_oos: dict[str, Any],
    concentration: dict[str, Any],
    config: dict[str, Any],
) -> dict[str, Any]:
    positive_regimes = sum(1 for v in per_regime_oos.values() if v["net_pnl"] > 0)
    pf = oos_metrics.get("profit_factor")
    has_losses = bool(oos_metrics.get("has_losses"))
    pf_pass = (pf is not None and pf > float(config["min_profit_factor"])) or (
        pf is None and has_losses is False and oos_metrics.get("gross_profit", 0) > 0
    )
    dd = oos_metrics.get("max_drawdown_pct")
    top_share = concentration.get("top_ticker_profit_share")
    gates = {
        "oos_profit_factor_gt_1_3": bool(pf_pass),
        "oos_net_return_positive": bool((oos_metrics.get("net_return_pct") or 0) > 0),
        "oos_max_drawdown_lt_15_pct": bool(dd is not None and dd < float(config["max_drawdown_pct"])),
        "positive_in_at_least_2_regimes": positive_regimes >= 2,
        "not_concentrated": bool(
            (top_share is not None and top_share <= float(config["max_ticker_profit_share"]))
            and concentration.get("profitable_tickers", 0) >= int(config["min_profitable_tickers"])
        ),
        "significant_sample": len(oos_trades) >= int(config["min_trades_significant"]),
    }
    gates["all_passed"] = all(gates.values())
    return gates


def simulate(panel: pd.DataFrame, regimes: dict[Any, str], config: dict[str, Any]) -> dict[str, Any]:
    """Simulasikan portofolio harian. Panel berisi satu baris per (ticker, date)."""
    fees = config["fees"]
    slippage = float(config["slippage_pct"])
    capital = float(config["capital"])
    max_positions = int(config["max_positions"])
    min_score = float(config["min_score"])
    ara_pct = float(config["ara_pct"]) / 100.0
    arb_pct = float(config["arb_pct"]) / 100.0
    participation = float(config["max_volume_participation"])
    train_ratio = float(config["train_ratio"])

    if panel.empty:
        empty_metrics = _equity_metrics([], capital, [])
        return {
            "config": config,
            "period_start": None,
            "period_end": None,
            "trades": [],
            "metrics": {
                "overall": empty_metrics,
                "in_sample": empty_metrics,
                "out_of_sample": empty_metrics,
                "per_regime": {},
                "per_regime_oos": {},
                "concentration": _concentration([]),
                "gates": {"all_passed": False, "reasons": ["tidak ada data"]},
                "significant": False,
            },
        }

    df = panel.copy()
    df["regime"] = [regimes.get(d, "unknown") for d in df["date"]]
    regime_bonus = {"bullish": 5.0, "bearish": -5.0, "sideways": 0.0, "unknown": 0.0}
    df["score"] = (df["score"] + df["regime"].map(regime_bonus)).clip(lower=0.0, upper=100.0)
    df["eligible"] = df["eligible"] & (df["score"] >= min_score)

    dates = sorted(df["date"].unique())
    split_index = min(max(int(len(dates) * train_ratio), 1), len(dates) - 1) if len(dates) > 1 else len(dates)
    split_date = dates[split_index] if split_index < len(dates) else None

    by_date = {d: g for d, g in df[df["eligible"]].groupby("date")}
    cash = capital
    pending: list[dict[str, Any]] = []
    trades: list[dict[str, Any]] = []
    equity_curve: list[dict[str, Any]] = []

    for day in dates:
        # 1. Jual pagi: posisi yang dibeli sore sebelumnya keluar di pembukaan hari ini.
        still_pending: list[dict[str, Any]] = []
        for pos in pending:
            if pos["exit_date"] != day:
                still_pending.append(pos)
                continue
            if pos["next_open"] <= pos["entry_raw_close"] * (1 - arb_pct):
                exit_raw = pos["next_close"]
                exit_reason = "arb_close"
            else:
                exit_raw = pos["next_open"]
                exit_reason = "open"
            exit_price = float(exit_raw) * (1 - slippage)
            sell_value = pos["shares"] * exit_price
            sell_fee = fee_cost(sell_value, "sell", fees)
            proceeds = sell_value - sell_fee
            net_pnl = proceeds - (pos["buy_value"] + pos["buy_fee"])
            cost_basis = pos["buy_value"] + pos["buy_fee"]
            cash += proceeds
            trades.append(
                {
                    "ticker": pos["ticker"],
                    "entry_date": pos["entry_date"].isoformat(),
                    "exit_date": day.isoformat(),
                    "entry_price": round(pos["entry_price"], 2),
                    "exit_price": round(exit_price, 2),
                    "shares": pos["shares"],
                    "lots": pos["shares"] // 100,
                    "buy_value": round(pos["buy_value"], 2),
                    "buy_fee": round(pos["buy_fee"], 2),
                    "sell_value": round(sell_value, 2),
                    "sell_fee": round(sell_fee, 2),
                    "net_pnl": round(net_pnl, 2),
                    "return_pct": round(net_pnl / cost_basis * 100, 4) if cost_basis else None,
                    "score": round(pos["score"], 2),
                    "regime": pos["regime"],
                    "exit_reason": exit_reason,
                }
            )
        pending = still_pending

        # 2. Beli sore: pilih kandidat terbaik di penutupan hari ini.
        day_rows = by_date.get(day)
        if day_rows is not None and not day_rows.empty:
            candidates = day_rows.sort_values(["score", "ticker"], ascending=[False, True]).head(max_positions)
            slot_budget = cash / max_positions if max_positions > 0 else 0.0
            for row in candidates.itertuples(index=False):
                if cash <= 0 or slot_budget <= 0:
                    break
                entry_price = float(row.close) * (1 + slippage)
                budget = min(slot_budget, cash)
                per_share_cost = entry_price * (1 + fees["buy_commission"] + fees["levy"])
                shares_by_budget = int(budget // (per_share_cost * 100)) * 100 if per_share_cost > 0 else 0
                shares_by_volume = int((float(row.avg_volume_20) * participation) // 100) * 100
                shares = min(shares_by_budget, shares_by_volume)
                if shares < 100:
                    continue
                buy_value = shares * entry_price
                buy_fee = fee_cost(buy_value, "buy", fees)
                if buy_value + buy_fee > cash:
                    continue
                cash -= buy_value + buy_fee
                pending.append(
                    {
                        "ticker": row.ticker,
                        "entry_date": day,
                        "entry_price": entry_price,
                        "entry_raw_close": float(row.close),
                        "shares": shares,
                        "buy_value": buy_value,
                        "buy_fee": buy_fee,
                        "score": float(row.score),
                        "regime": str(row.regime),
                        "exit_date": row.next_date,
                        "next_open": float(row.next_open),
                        "next_close": float(row.next_close),
                    }
                )

        # 3. Tandai ke ekuitas di penutupan (posisi terbuka dinilai pada harga beli tanpa slippage).
        open_value = sum(pos["shares"] * pos["entry_raw_close"] for pos in pending)
        equity_curve.append({"date": day.isoformat(), "equity": round(cash + open_value, 2)})

    period_start = dates[0].isoformat()
    period_end = dates[-1].isoformat()

    def _subset(start_after: bool) -> list[dict[str, Any]]:
        if split_date is None:
            return [] if start_after else trades
        if start_after:
            return [t for t in trades if t["entry_date"] >= split_date.isoformat()]
        return [t for t in trades if t["entry_date"] < split_date.isoformat()]

    is_trades = _subset(False)
    oos_trades = _subset(True)
    if split_date is not None:
        is_curve = [p for p in equity_curve if p["date"] < split_date.isoformat()]
        oos_curve = [p for p in equity_curve if p["date"] >= split_date.isoformat()]
        is_initial = capital
        oos_initial = is_curve[-1]["equity"] if is_curve else capital
    else:
        is_curve, oos_curve = equity_curve, []
        is_initial, oos_initial = capital, capital

    overall_metrics = _equity_metrics(equity_curve, capital, trades)
    is_metrics = _equity_metrics(is_curve, is_initial, is_trades)
    oos_metrics = _equity_metrics(oos_curve, oos_initial, oos_trades)

    per_regime = _regime_metrics(trades)
    per_regime_oos = _regime_metrics(oos_trades)
    concentration = _concentration(oos_trades if oos_trades else trades)

    positive_regimes = sum(1 for v in per_regime_oos.values() if v["net_pnl"] > 0)
    gates = _build_gates(oos_metrics, oos_trades, per_regime_oos, concentration, config)

    return {
        "config": config,
        "period_start": period_start,
        "period_end": period_end,
        "split_date": split_date.isoformat() if split_date is not None else None,
        "trades": trades,
        "equity_curve": equity_curve,
        "metrics": {
            "overall": overall_metrics,
            "in_sample": is_metrics,
            "out_of_sample": oos_metrics,
            "per_regime": per_regime,
            "per_regime_oos": per_regime_oos,
            "concentration": concentration,
            "gates": gates,
            "significant": len(oos_trades) >= int(config["min_trades_significant"]),
            "positive_regimes_oos": positive_regimes,
            "notes": [
                "Mode B memakai data harian: entry di harga penutupan t (asumsi order MOC) + slippage, exit di pembukaan t+1 + slippage.",
                "Jika pembukaan t+1 berada di batas ARB, exit dilakukan di penutupan t+1.",
                "Sinyal memakai data sampai penutupan t; tidak ada data masa depan dalam fitur atau skor.",
                "Split in-sample/out-of-sample kronologis; parameter tidak dioptimalkan pada data ini.",
            ],
        },
    }


DEFAULT_INTRADAY_CONFIG: dict[str, Any] = {
    **copy.deepcopy(DEFAULT_CONFIG),
    "strategy": "morning_buy_afternoon_sell",
    "mode": "morning_intraday",
    "label": "Beli pagi (entry 10:20 WIB setelah sinyal 10:15), jual sore (penutupan bar 15:30 WIB)",
    "decision_time": "10:15",
    "exit_time": "15:30",
    "min_history": 5,
    "min_avg_value": 1_000_000_000,
    "min_trading_days": 10,
    "rvol_window": 5,
}


def build_intraday_config(overrides: dict[str, Any] | None = None) -> dict[str, Any]:
    config = copy.deepcopy(DEFAULT_INTRADAY_CONFIG)
    if not overrides:
        return config
    for key, value in overrides.items():
        if value is None:
            continue
        if key == "fees" and isinstance(value, dict):
            config["fees"].update({k: v for k, v in value.items() if v is not None})
        else:
            config[key] = value
    return config


def _minutes_of_day(value: str) -> int:
    hour, minute = value.split(":")
    return int(hour) * 60 + int(minute)


def _format_minutes(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def compute_intraday_features(frame: pd.DataFrame, ticker: str, config: dict[str, Any]) -> pd.DataFrame:
    """Fitur Mode A dari bar 5m. Baris keputusan (10:15) hanya memakai bar sampai waktu itu."""
    df = frame.sort_values("ts").reset_index(drop=True).copy()
    if df.empty:
        return pd.DataFrame()

    wib = pd.to_datetime(df["ts"], utc=True).dt.tz_convert("Asia/Jakarta")
    df["date"] = wib.dt.date
    df["minute"] = wib.dt.hour * 60 + wib.dt.minute
    for col in ("open", "high", "low", "close", "volume"):
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=["open", "high", "low", "close", "volume"]).reset_index(drop=True)
    if df.empty:
        return pd.DataFrame()

    df["ticker"] = ticker
    close = df["close"]
    df["ema9"] = ema(close, 9)
    df["ema20"] = ema(close, 20)
    df["rsi14"] = rsi(close, 14)
    typical = (df["high"] + df["low"] + close) / 3
    day = df["date"]
    cum_pv = (typical * df["volume"]).groupby(day).cumsum()
    cum_vol = df["volume"].groupby(day).cumsum()
    df["vwap"] = cum_pv / cum_vol.replace(0, np.nan)
    df["day_high"] = df.groupby("date")["high"].cummax()
    df["day_low"] = df.groupby("date")["low"].cummin()
    df["day_open"] = df.groupby("date")["open"].transform("first")
    df["rvol"] = rvol_intraday(df, window=int(config.get("rvol_window", 5)))
    df["bar_value"] = close * df["volume"]

    day_meta = (
        df.groupby("date")
        .agg(
            day_close=("close", "last"),
            day_volume=("volume", "sum"),
            day_value=("bar_value", "sum"),
        )
        .reset_index()
        .sort_values("date")
        .reset_index(drop=True)
    )
    day_meta["day_index"] = np.arange(len(day_meta))
    day_meta["prev_close"] = day_meta["day_close"].shift(1)
    day_meta["avg_value_prior"] = day_meta["day_value"].shift(1).rolling(20, min_periods=5).mean()
    day_meta["avg_volume_prior"] = day_meta["day_volume"].shift(1).rolling(20, min_periods=5).mean()

    decision_min = _minutes_of_day(str(config["decision_time"]))
    exit_min = _minutes_of_day(str(config["exit_time"]))

    next_open = df["open"].shift(-1)
    next_date = df["date"].shift(-1)
    next_minute = df["minute"].shift(-1)
    df["entry_raw"] = np.where((next_date == df["date"]) & (next_minute == df["minute"] + 5), next_open, np.nan)

    exit_bars = df[df["minute"] == exit_min][["date", "close"]].rename(columns={"close": "exit_bar_close"})
    day_meta = day_meta.merge(exit_bars, on="date", how="left")
    day_meta["exit_raw"] = day_meta["exit_bar_close"].fillna(day_meta["day_close"])
    day_meta["exit_label"] = np.where(day_meta["exit_bar_close"].notna(), str(config["exit_time"]), "tutup")

    dec = df[df["minute"] == decision_min].copy()
    if dec.empty:
        return pd.DataFrame()
    dec = dec.merge(
        day_meta[["date", "day_index", "prev_close", "avg_value_prior", "avg_volume_prior", "exit_raw", "exit_label"]],
        on="date",
        how="left",
    )
    dec["day_return"] = dec["close"] / dec["prev_close"] - 1
    hl_range = (dec["day_high"] - dec["day_low"]).replace(0, np.nan)
    dec["range_pos"] = ((dec["close"] - dec["day_low"]) / hl_range).fillna(0.5)
    dec["morning_range_pct"] = (dec["day_high"] - dec["day_low"]) / dec["prev_close"]
    dec["vwap_dist"] = dec["close"] / dec["vwap"] - 1
    dec["entry_time"] = _format_minutes(decision_min + 5)

    score = pd.Series(0.0, index=dec.index)
    c = dec["close"]
    score += np.where(c > dec["vwap"], 10.0, 0.0)
    score += np.where(c > dec["ema9"], 8.0, 0.0)
    score += np.where(dec["ema9"] > dec["ema20"], 7.0, 0.0)
    dr = dec["day_return"]
    score += np.select([(dr > 0) & (dr <= 0.05), dr > 0.05], [10.0, 4.0], default=0.0)
    rsi14 = dec["rsi14"]
    score += np.select(
        [
            (rsi14 >= 50) & (rsi14 <= 70),
            ((rsi14 >= 45) & (rsi14 < 50)) | ((rsi14 > 70) & (rsi14 <= 75)),
        ],
        [10.0, 5.0],
        default=0.0,
    )
    score += np.select([dec["range_pos"] >= 0.75, dec["range_pos"] >= 0.55], [12.0, 6.0], default=0.0)
    score += np.where(c > dec["day_open"], 8.0, 0.0)
    rv = dec["rvol"]
    score += np.select([rv >= 2.0, rv >= 1.5, rv >= 1.2, rv >= 1.0], [12.0, 8.0, 4.0, 2.0], default=0.0)
    mr = dec["morning_range_pct"]
    score += np.select(
        [
            (mr >= 0.008) & (mr <= 0.04),
            ((mr >= 0.005) & (mr < 0.008)) | ((mr > 0.04) & (mr <= 0.06)),
        ],
        [10.0, 5.0],
        default=0.0,
    )
    score += np.where((dec["vwap_dist"] >= 0) & (dec["vwap_dist"] <= 0.03), 5.0, 0.0)
    dec["score"] = score.clip(lower=0.0, upper=100.0)

    dec["eligible"] = (
        (dec["day_index"] >= int(config["min_history"]))
        & (c >= float(config["min_price"]))
        & (dec["avg_value_prior"] >= float(config["min_avg_value"]))
        & (dec["day_return"] < float(config["ara_pct"]) / 100.0)
        & dec["entry_raw"].notna()
        & (dec["entry_raw"] > 0)
        & dec["exit_raw"].notna()
        & (dec["exit_raw"] > 0)
        & dec["prev_close"].notna()
        & dec["vwap"].notna()
        & dec["rsi14"].notna()
        & dec["rvol"].notna()
        & dec["avg_volume_prior"].notna()
        & (dec["morning_range_pct"] > 0)
    )

    return dec[
        [
            "date",
            "ticker",
            "close",
            "score",
            "eligible",
            "entry_raw",
            "exit_raw",
            "entry_time",
            "exit_label",
            "avg_volume_prior",
            "day_return",
            "rvol",
            "vwap",
        ]
    ].reset_index(drop=True)


def simulate_intraday(panel: pd.DataFrame, regimes: dict[Any, str], config: dict[str, Any]) -> dict[str, Any]:
    """Simulasi Mode A: entry di pembukaan bar setelah sinyal pagi, exit di penutupan bar sore hari yang sama."""
    fees = config["fees"]
    slippage = float(config["slippage_pct"])
    capital = float(config["capital"])
    max_positions = int(config["max_positions"])
    min_score = float(config["min_score"])
    participation = float(config["max_volume_participation"])
    train_ratio = float(config["train_ratio"])

    if panel.empty:
        empty_metrics = _equity_metrics([], capital, [])
        return {
            "config": config,
            "period_start": None,
            "period_end": None,
            "split_date": None,
            "trades": [],
            "equity_curve": [],
            "metrics": {
                "overall": empty_metrics,
                "in_sample": empty_metrics,
                "out_of_sample": empty_metrics,
                "per_regime": {},
                "per_regime_oos": {},
                "concentration": _concentration([]),
                "gates": {"all_passed": False, "reasons": ["tidak ada data"]},
                "significant": False,
                "positive_regimes_oos": 0,
                "notes": [],
            },
        }

    df = panel.copy()
    df["regime"] = [regimes.get(d, "unknown") for d in df["date"]]
    regime_bonus = {"bullish": 5.0, "bearish": -5.0, "sideways": 0.0, "unknown": 0.0}
    df["score"] = (df["score"] + df["regime"].map(regime_bonus).fillna(0.0)).clip(lower=0.0, upper=100.0)
    df["eligible"] = df["eligible"] & (df["score"] >= min_score)

    dates = sorted(df["date"].unique())
    split_index = min(max(int(len(dates) * train_ratio), 1), len(dates) - 1) if len(dates) > 1 else len(dates)
    split_date = dates[split_index] if split_index < len(dates) else None

    by_date = {d: g for d, g in df[df["eligible"]].groupby("date")}
    cash = capital
    trades: list[dict[str, Any]] = []
    equity_curve: list[dict[str, Any]] = []

    for day in dates:
        day_rows = by_date.get(day)
        if day_rows is not None and not day_rows.empty:
            candidates = day_rows.sort_values(["score", "ticker"], ascending=[False, True]).head(max_positions)
            slot_budget = cash / max_positions if max_positions > 0 else 0.0
            for row in candidates.itertuples(index=False):
                if cash <= 0 or slot_budget <= 0:
                    break
                entry_price = float(row.entry_raw) * (1 + slippage)
                budget = min(slot_budget, cash)
                per_share_cost = entry_price * (1 + fees["buy_commission"] + fees["levy"])
                shares_by_budget = int(budget // (per_share_cost * 100)) * 100 if per_share_cost > 0 else 0
                shares_by_volume = int((float(row.avg_volume_prior) * participation) // 100) * 100
                shares = min(shares_by_budget, shares_by_volume)
                if shares < 100:
                    continue
                buy_value = shares * entry_price
                buy_fee = fee_cost(buy_value, "buy", fees)
                if buy_value + buy_fee > cash:
                    continue
                exit_price = float(row.exit_raw) * (1 - slippage)
                sell_value = shares * exit_price
                sell_fee = fee_cost(sell_value, "sell", fees)
                proceeds = sell_value - sell_fee
                net_pnl = proceeds - (buy_value + buy_fee)
                cost_basis = buy_value + buy_fee
                cash += net_pnl
                trades.append(
                    {
                        "ticker": row.ticker,
                        "entry_date": day.isoformat(),
                        "exit_date": day.isoformat(),
                        "entry_time": str(row.entry_time),
                        "exit_time": str(row.exit_label),
                        "entry_price": round(entry_price, 2),
                        "exit_price": round(exit_price, 2),
                        "shares": shares,
                        "lots": shares // 100,
                        "buy_value": round(buy_value, 2),
                        "buy_fee": round(buy_fee, 2),
                        "sell_value": round(sell_value, 2),
                        "sell_fee": round(sell_fee, 2),
                        "net_pnl": round(net_pnl, 2),
                        "return_pct": round(net_pnl / cost_basis * 100, 4) if cost_basis else None,
                        "score": round(float(row.score), 2),
                        "regime": str(row.regime),
                        "exit_reason": "close" if row.exit_label == config["exit_time"] else "close_fallback",
                    }
                )
        equity_curve.append({"date": day.isoformat(), "equity": round(cash, 2)})

    period_start = dates[0].isoformat()
    period_end = dates[-1].isoformat()

    def _subset(start_after: bool) -> list[dict[str, Any]]:
        if split_date is None:
            return [] if start_after else trades
        if start_after:
            return [t for t in trades if t["entry_date"] >= split_date.isoformat()]
        return [t for t in trades if t["entry_date"] < split_date.isoformat()]

    is_trades = _subset(False)
    oos_trades = _subset(True)
    if split_date is not None:
        is_curve = [p for p in equity_curve if p["date"] < split_date.isoformat()]
        oos_curve = [p for p in equity_curve if p["date"] >= split_date.isoformat()]
        is_initial = capital
        oos_initial = is_curve[-1]["equity"] if is_curve else capital
    else:
        is_curve, oos_curve = equity_curve, []
        is_initial, oos_initial = capital, capital

    overall_metrics = _equity_metrics(equity_curve, capital, trades)
    is_metrics = _equity_metrics(is_curve, is_initial, is_trades)
    oos_metrics = _equity_metrics(oos_curve, oos_initial, oos_trades)
    per_regime = _regime_metrics(trades)
    per_regime_oos = _regime_metrics(oos_trades)
    concentration = _concentration(oos_trades if oos_trades else trades)
    gates = _build_gates(oos_metrics, oos_trades, per_regime_oos, concentration, config)
    positive_regimes = sum(1 for v in per_regime_oos.values() if v["net_pnl"] > 0)

    return {
        "config": config,
        "period_start": period_start,
        "period_end": period_end,
        "split_date": split_date.isoformat() if split_date is not None else None,
        "trades": trades,
        "equity_curve": equity_curve,
        "metrics": {
            "overall": overall_metrics,
            "in_sample": is_metrics,
            "out_of_sample": oos_metrics,
            "per_regime": per_regime,
            "per_regime_oos": per_regime_oos,
            "concentration": concentration,
            "gates": gates,
            "significant": len(oos_trades) >= int(config["min_trades_significant"]),
            "positive_regimes_oos": positive_regimes,
            "notes": [
                f"Mode A memakai bar 5m: sinyal dihitung di penutupan bar {config['decision_time']} WIB dari data sampai bar itu saja.",
                f"Entry di pembukaan bar berikutnya ({_format_minutes(_minutes_of_day(str(config['decision_time'])) + 5)} WIB) + slippage; exit di penutupan bar {config['exit_time']} WIB (atau bar terakhir hari itu bila tidak ada) + slippage.",
                "Semua posisi ditutup di hari yang sama (tidak ada risiko gap overnight). ARA dicek dari kenaikan harga sampai bar sinyal; ARB intraday belum dimodelkan.",
                "Data 5m Yahoo Finance delayed ±15 menit dan histori terbatas; hasil belum signifikan bila trade out-of-sample < 30.",
                "Split in-sample/out-of-sample kronologis; parameter tidak dioptimalkan pada data ini.",
            ],
        },
    }

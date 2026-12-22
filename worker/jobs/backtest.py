from __future__ import annotations

import argparse
from datetime import datetime, timezone

import pandas as pd
import psycopg

from worker.backtest import (
    build_config,
    build_intraday_config,
    compute_features,
    compute_intraday_features,
    regime_by_date,
    simulate,
    simulate_intraday,
)
from worker.db import get_conn


def _load_prices(cur) -> pd.DataFrame:
    cur.execute(
        """
        select s.code, p.ts, p.open, p.high, p.low, p.close, p.volume
        from stock_prices p
        join stocks s on s.id = p.stock_id
        where p.interval = '1d' and p.is_valid
          and s.status = 'active' and s.tier in ('core', 'extended')
        order by s.code, p.ts
        """
    )
    rows = cur.fetchall()
    if not rows:
        return pd.DataFrame()
    frame = pd.DataFrame(rows)
    frame["ts"] = pd.to_datetime(frame["ts"], utc=True)
    for col in ("open", "high", "low", "close", "volume"):
        frame[col] = pd.to_numeric(frame[col], errors="coerce")
    return frame


def _load_index(cur) -> pd.DataFrame:
    cur.execute(
        """
        select p.ts, p.close
        from stock_prices p
        join stocks s on s.id = p.stock_id
        where s.code = 'JKSE' and p.interval = '1d' and p.is_valid
        order by p.ts
        """
    )
    rows = cur.fetchall()
    if not rows:
        return pd.DataFrame()
    frame = pd.DataFrame(rows)
    frame["ts"] = pd.to_datetime(frame["ts"], utc=True)
    frame["close"] = pd.to_numeric(frame["close"], errors="coerce")
    return frame


def build_panel(prices: pd.DataFrame, config: dict) -> pd.DataFrame:
    if prices.empty:
        return pd.DataFrame()
    parts = []
    for code, group in prices.groupby("code", sort=False):
        features = compute_features(group, str(code), config)
        if not features.empty:
            parts.append(features)
    if not parts:
        return pd.DataFrame()
    return pd.concat(parts, ignore_index=True)


def _load_intraday(cur) -> pd.DataFrame:
    cur.execute(
        """
        select s.code, p.ts, p.open, p.high, p.low, p.close, p.volume
        from stock_prices p
        join stocks s on s.id = p.stock_id
        where p.interval = '5m' and p.is_valid
          and s.status = 'active' and s.tier = 'core'
        order by s.code, p.ts
        """
    )
    rows = cur.fetchall()
    if not rows:
        return pd.DataFrame()
    frame = pd.DataFrame(rows)
    frame["ts"] = pd.to_datetime(frame["ts"], utc=True)
    for col in ("open", "high", "low", "close", "volume"):
        frame[col] = pd.to_numeric(frame[col], errors="coerce")
    return frame


def build_intraday_panel(bars: pd.DataFrame, config: dict) -> pd.DataFrame:
    if bars.empty:
        return pd.DataFrame()
    parts = []
    for code, group in bars.groupby("code", sort=False):
        features = compute_intraday_features(group, str(code), config)
        if not features.empty:
            parts.append(features)
    if not parts:
        return pd.DataFrame()
    return pd.concat(parts, ignore_index=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Backtest Mode A (pagi–sore) dan Mode B (sore–pagi).")
    parser.add_argument("--mode", choices=["overnight", "morning"], default="overnight")
    parser.add_argument("--capital", type=float, default=None)
    parser.add_argument("--max-positions", type=int, default=None)
    parser.add_argument("--train-ratio", type=float, default=None)
    parser.add_argument("--slippage", type=float, default=None)
    parser.add_argument("--min-score", type=float, default=None)
    parser.add_argument("--min-avg-value", type=float, default=None)
    args = parser.parse_args()

    overrides = {
        "capital": args.capital,
        "max_positions": args.max_positions,
        "train_ratio": args.train_ratio,
        "slippage_pct": args.slippage,
        "min_score": args.min_score,
        "min_avg_value": args.min_avg_value,
    }
    is_morning = args.mode == "morning"
    config = build_intraday_config(overrides) if is_morning else build_config(overrides)
    job_type = "backtest_morning" if is_morning else "backtest_overnight"

    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "insert into data_ingestion_runs (job_type, provider) values (%s, 'internal') returning id",
            (job_type,),
        )
        run_id = cur.fetchone()["id"]

        if is_morning:
            bars = _load_intraday(cur)
            if bars.empty:
                raise SystemExit("Tidak ada data intraday 5m. Jalankan npm run worker:ingest -- --no-daily --intraday-period 60d.")
            trading_days = pd.to_datetime(bars["ts"], utc=True).dt.tz_convert("Asia/Jakarta").dt.date.nunique()
            min_days = int(config["min_trading_days"])
            if trading_days < min_days:
                raise SystemExit(
                    f"Histori intraday belum cukup: {trading_days} hari perdagangan, minimal {min_days} hari. "
                    "Backtest Mode A ditolak agar hasil tidak menyesatkan."
                )
            panel = build_intraday_panel(bars, config)
            index_frame = _load_index(cur)
            regimes = regime_by_date(index_frame)
            result = simulate_intraday(panel, regimes, config)
        else:
            prices = _load_prices(cur)
            if prices.empty:
                raise SystemExit("Tidak ada data harga harian. Jalankan npm run worker:ingest terlebih dahulu.")
            index_frame = _load_index(cur)
            regimes = regime_by_date(index_frame)
            panel = build_panel(prices, config)
            result = simulate(panel, regimes, config)

        metrics = result["metrics"]
        metrics["equity_curve"] = result["equity_curve"]
        period_start = result["period_start"]
        period_end = result["period_end"]
        trades = result["trades"]

        cur.execute(
            """
            insert into backtest_results (
              strategy_config_json, period_start, period_end, metrics_json, trades_json
            ) values (%s, %s, %s, %s, %s) returning id
            """,
            (
                psycopg.types.json.Jsonb(result["config"]),
                period_start,
                period_end,
                psycopg.types.json.Jsonb(metrics),
                psycopg.types.json.Jsonb(trades),
            ),
        )
        backtest_id = cur.fetchone()["id"]

        summary = {
            "backtest_id": str(backtest_id),
            "tickers_in_panel": int(panel["ticker"].nunique()) if not panel.empty else 0,
            "trades": len(trades),
            "oos_trades": metrics["out_of_sample"]["total_trades"],
            "oos_net_return_pct": metrics["out_of_sample"]["net_return_pct"],
            "oos_profit_factor": metrics["out_of_sample"]["profit_factor"],
            "oos_max_drawdown_pct": metrics["out_of_sample"]["max_drawdown_pct"],
            "gates_all_passed": metrics["gates"]["all_passed"],
        }
        cur.execute(
            """
            update data_ingestion_runs
            set finished_at = now(), status = 'success', rows_valid = %s, details_json = %s
            where id = %s
            """,
            (len(trades), psycopg.types.json.Jsonb(summary), run_id),
        )

        overall = metrics["overall"]
        oos = metrics["out_of_sample"]
        print(f"Backtest {backtest_id} selesai: {period_start} s/d {period_end}")
        print(f"  Saham di panel: {summary['tickers_in_panel']}, total trade: {overall['total_trades']}")
        print(
            f"  Keseluruhan: net return {overall['net_return_pct']}%, PF {overall['profit_factor']}, "
            f"max DD {overall['max_drawdown_pct']}%"
        )
        print(
            f"  Out-of-sample: trade {oos['total_trades']}, win rate {oos['win_rate_pct']}%, "
            f"net return {oos['net_return_pct']}%, PF {oos['profit_factor']}, max DD {oos['max_drawdown_pct']}%"
        )
        print(f"  Gate kelayakan lolos semua: {metrics['gates']['all_passed']} -> {metrics['gates']}")
        print(f"  Waktu simpan: {datetime.now(timezone.utc).isoformat()}")


if __name__ == "__main__":
    main()

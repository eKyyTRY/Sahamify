from __future__ import annotations

from datetime import datetime, timezone

import pandas as pd
import psycopg

from worker.db import get_conn
from worker.indicators import compute_indicators
from worker.market import classify_regime, clean_value
from worker.scoring import DEFAULT_CONFIG, score_stock

UPSERT_INDICATORS = """
insert into technical_indicators (
  stock_id, interval, ts, vwap, ema9, ema20, rsi7, rsi14, macd, macd_signal, macd_hist,
  bb_upper, bb_mid, bb_lower, atr14, rvol, volume_zscore, support_json, resistance_json,
  computed_at, config_version
) values (
  %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
  %s, %s, %s, %s, %s, %s, %s, %s,
  %s, %s
)
on conflict (stock_id, interval, ts) do update set
  vwap = excluded.vwap,
  ema9 = excluded.ema9,
  ema20 = excluded.ema20,
  rsi7 = excluded.rsi7,
  rsi14 = excluded.rsi14,
  macd = excluded.macd,
  macd_signal = excluded.macd_signal,
  macd_hist = excluded.macd_hist,
  bb_upper = excluded.bb_upper,
  bb_mid = excluded.bb_mid,
  bb_lower = excluded.bb_lower,
  atr14 = excluded.atr14,
  rvol = excluded.rvol,
  volume_zscore = excluded.volume_zscore,
  support_json = excluded.support_json,
  resistance_json = excluded.resistance_json,
  computed_at = excluded.computed_at,
  config_version = excluded.config_version
"""

UPSERT_SCORES = """
insert into stock_scores (
  stock_id, as_of, score, category, technical_score, volume_liquidity_score,
  fundamental_score, ml_score, eligible, excluded_reasons_json, breakdown_json,
  scoring_config_version, data_quality, source
) values (
  %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
)
on conflict (stock_id, as_of, scoring_config_version) do update set
  score = excluded.score,
  category = excluded.category,
  technical_score = excluded.technical_score,
  volume_liquidity_score = excluded.volume_liquidity_score,
  fundamental_score = excluded.fundamental_score,
  ml_score = excluded.ml_score,
  eligible = excluded.eligible,
  excluded_reasons_json = excluded.excluded_reasons_json,
  breakdown_json = excluded.breakdown_json,
  data_quality = excluded.data_quality,
  source = excluded.source,
  created_at = now()
"""


def _load_prices(cur, stock_id: str, interval: str) -> pd.DataFrame:
    cur.execute(
        """
        select ts, open, high, low, close, adj_close, volume
        from stock_prices
        where stock_id = %s and interval = %s and is_valid
        order by ts asc
        """,
        (stock_id, interval),
    )
    rows = cur.fetchall()
    if not rows:
        return pd.DataFrame()
    frame = pd.DataFrame(rows)
    frame["ts"] = pd.to_datetime(frame["ts"], utc=True)
    for col in ("open", "high", "low", "close", "adj_close", "volume"):
        frame[col] = pd.to_numeric(frame[col])
    return frame


def _store_indicators(cur, stock_id: str, interval: str, ind: pd.DataFrame, version: str, limit: int | None) -> None:
    if ind.empty:
        return
    subset = ind.tail(limit) if limit else ind
    now = datetime.now(timezone.utc)
    cur.execute("delete from technical_indicators where stock_id = %s and interval = %s", (stock_id, interval))
    rows = []
    for _, row in subset.iterrows():
        supports = row.get("support_json")
        resistances = row.get("resistance_json")
        rows.append(
            (
                stock_id,
                interval,
                row["ts"].to_pydatetime(),
                clean_value(row.get("vwap")),
                clean_value(row.get("ema9")),
                clean_value(row.get("ema20")),
                clean_value(row.get("rsi7")),
                clean_value(row.get("rsi14")),
                clean_value(row.get("macd")),
                clean_value(row.get("macd_signal")),
                clean_value(row.get("macd_hist")),
                clean_value(row.get("bb_upper")),
                clean_value(row.get("bb_mid")),
                clean_value(row.get("bb_lower")),
                clean_value(row.get("atr14")),
                clean_value(row.get("rvol")),
                clean_value(row.get("volume_zscore")),
                None if supports is None else psycopg.types.json.Jsonb(supports),
                None if resistances is None else psycopg.types.json.Jsonb(resistances),
                now,
                version,
            )
        )
    cur.executemany(UPSERT_INDICATORS, rows)


def _latest_fundamentals(cur, stock_id: str) -> dict | None:
    cur.execute(
        """
        select per, pbv, roe, roa, der, eps, npm, current_ratio
        from fundamentals where stock_id = %s order by as_of desc limit 1
        """,
        (stock_id,),
    )
    row = cur.fetchone()
    if not row:
        return None
    return {k: clean_value(v) for k, v in row.items()}


def _compute_scores(cur, stocks, config: dict, params: dict, indicator_version: str) -> int:
    scored = 0
    for stock in stocks:
        daily = _load_prices(cur, stock["id"], "1d")
        if len(daily) < 30:
            continue
        ind = compute_indicators(
            daily,
            "1d",
            rvol_window=int(params.get("rvol_window", 20)),
            sr_lookback=int(params.get("support_resistance_lookback", 20)),
        )
        latest_ind = ind.iloc[-1]
        close = float(daily["close"].iloc[-1])
        prev_close = float(daily["close"].iloc[-2])
        change_pct = (close / prev_close - 1) * 100 if prev_close else None
        recent = daily.tail(int(params.get("rvol_window", 20)))
        avg_value = float((recent["close"] * recent["volume"]).mean())

        supports = latest_ind.get("support_json") or []
        resistances = latest_ind.get("resistance_json") or []
        fundamentals = _latest_fundamentals(cur, stock["id"])

        ctx = {
            "close": close,
            "change_pct": change_pct,
            "ema9": clean_value(latest_ind.get("ema9")),
            "ema20": clean_value(latest_ind.get("ema20")),
            "rsi7": clean_value(latest_ind.get("rsi7")),
            "rsi14": clean_value(latest_ind.get("rsi14")),
            "macd_hist": clean_value(latest_ind.get("macd_hist")),
            "bb_upper": clean_value(latest_ind.get("bb_upper")),
            "bb_mid": clean_value(latest_ind.get("bb_mid")),
            "bb_lower": clean_value(latest_ind.get("bb_lower")),
            "atr14": clean_value(latest_ind.get("atr14")),
            "rvol": clean_value(latest_ind.get("rvol")),
            "volume_zscore": clean_value(latest_ind.get("volume_zscore")),
            "vwap": clean_value(latest_ind.get("vwap")),
            "supports": supports,
            "resistances": resistances,
            "avg_value_20d": avg_value,
            "fundamentals": fundamentals,
            "status": stock["status"],
            "tier": stock["tier"],
        }
        result = score_stock(ctx, config)
        as_of = daily["ts"].iloc[-1].to_pydatetime()
        cur.execute(
            UPSERT_SCORES,
            (
                stock["id"],
                as_of,
                result["score"],
                result["category"],
                result["technical_score"],
                result["volume_liquidity_score"],
                result["fundamental_score"],
                result["ml_score"],
                result["eligible"],
                psycopg.types.json.Jsonb(result["excluded_reasons"]),
                psycopg.types.json.Jsonb(result["breakdown"]),
                config["version"],
                "eod",
                "yahoo",
            ),
        )
        scored += 1
    return scored


def _build_snapshot(cur) -> int | None:
    cur.execute(
        """
        with latest as (
          select distinct on (sp.stock_id)
            sp.stock_id, sp.ts, sp.open, sp.high, sp.low, sp.close, sp.volume
          from stock_prices sp
          join stocks s on s.id = sp.stock_id
          where sp.interval = '1d' and sp.is_valid and s.tier <> 'index' and s.status = 'active'
          order by sp.stock_id, sp.ts desc
        ),
        latest_prev as (
          select l.*,
                 (select p.close from stock_prices p
                  where p.stock_id = l.stock_id and p.interval = '1d' and p.is_valid and p.ts < l.ts
                  order by p.ts desc limit 1) as prev_close
          from latest l
        )
        select lp.stock_id, s.ticker, s.code, s.name, s.sector, lp.ts, lp.close, lp.open, lp.high, lp.low,
               lp.volume, lp.prev_close
        from latest_prev lp
        join stocks s on s.id = lp.stock_id
        where lp.ts = (select max(ts) from latest)
        """
    )
    rows = cur.fetchall()
    if not rows:
        return None

    items = []
    for row in rows:
        close = float(row["close"])
        prev = row["prev_close"]
        change_pct = ((close / float(prev) - 1) * 100) if prev else None
        volume = int(row["volume"])
        items.append(
            {
                "ticker": row["ticker"],
                "code": row["code"],
                "name": row["name"],
                "sector": row["sector"],
                "close": close,
                "change_pct": clean_value(change_pct),
                "volume": volume,
                "value": close * volume,
            }
        )

    as_of = max(row["ts"] for row in rows)
    with_change = [i for i in items if i["change_pct"] is not None]
    gainers = sorted(with_change, key=lambda i: i["change_pct"], reverse=True)[:5]
    losers = sorted(with_change, key=lambda i: i["change_pct"])[:5]
    top_volume = sorted(items, key=lambda i: i["volume"], reverse=True)[:5]
    top_value = sorted(items, key=lambda i: i["value"], reverse=True)[:5]

    sector_map: dict[str, list[float]] = {}
    for item in with_change:
        sector_map.setdefault(item["sector"], []).append(item["change_pct"])
    sectors = [
        {"sector": sector, "avg_change_pct": round(sum(vals) / len(vals), 4), "count": len(vals)}
        for sector, vals in sector_map.items()
    ]
    sectors.sort(key=lambda s: s["avg_change_pct"], reverse=True)

    advancers = sum(1 for i in with_change if i["change_pct"] > 0)
    decliners = sum(1 for i in with_change if i["change_pct"] < 0)
    unchanged = len(with_change) - advancers - decliners

    cur.execute("select id from stocks where ticker = '^JKSE' limit 1")
    index_row = cur.fetchone()
    ihsg_value = ihsg_change = None
    regime = None
    regime_detail: dict = {"regime": None, "ema50": None, "return_60d": None}
    if index_row:
        cur.execute(
            """
            select ts, close from stock_prices
            where stock_id = %s and interval = '1d' and is_valid
            order by ts asc
            """,
            (index_row["id"],),
        )
        idx_rows = cur.fetchall()
        if idx_rows:
            closes = pd.Series([float(r["close"]) for r in idx_rows])
            ihsg_value = float(closes.iloc[-1])
            if len(closes) >= 2:
                ihsg_change = (ihsg_value / float(closes.iloc[-2]) - 1) * 100
            regime_detail = classify_regime(closes)
            regime = regime_detail["regime"]

    summary = {
        "advancers": advancers,
        "decliners": decliners,
        "unchanged": unchanged,
        "total_stocks": len(items),
        "regime_detail": regime_detail,
    }

    cur.execute(
        """
        insert into market_snapshots (
          as_of, ihsg_value, ihsg_change_pct, regime, summary_json, top_gainers_json,
          top_losers_json, top_volume_json, top_value_json, sector_performance_json,
          data_quality, source
        ) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'eod', 'yahoo')
        """,
        (
            as_of,
            clean_value(ihsg_value),
            clean_value(ihsg_change),
            regime,
            psycopg.types.json.Jsonb(summary),
            psycopg.types.json.Jsonb(gainers),
            psycopg.types.json.Jsonb(losers),
            psycopg.types.json.Jsonb(top_volume),
            psycopg.types.json.Jsonb(top_value),
            psycopg.types.json.Jsonb(sectors),
        ),
    )
    return len(items)


def main() -> None:
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "select version, weights_json, params_json from scoring_configs where is_active order by created_at desc limit 1"
        )
        cfg_row = cur.fetchone()
        if not cfg_row:
            raise SystemExit("Tidak ada scoring_configs aktif. Jalankan npm run db:seed.")
        config = {
            "version": cfg_row["version"],
            "weights": {**DEFAULT_CONFIG["weights"], **cfg_row["weights_json"]},
            "params": {**DEFAULT_CONFIG["params"], **cfg_row["params_json"]},
        }
        params = config["params"]

        cur.execute("insert into data_ingestion_runs (job_type, provider) values ('compute_analysis', 'internal') returning id")
        run_id = cur.fetchone()["id"]

        cur.execute("select id, ticker, tier, status from stocks where status = 'active' order by ticker")
        stocks = cur.fetchall()

        indicator_version = "ind-v1"
        processed = 0
        for stock in stocks:
            daily = _load_prices(cur, stock["id"], "1d")
            if len(daily) >= 30:
                ind = compute_indicators(
                    daily,
                    "1d",
                    rvol_window=int(params.get("rvol_window", 20)),
                    sr_lookback=int(params.get("support_resistance_lookback", 20)),
                )
                _store_indicators(cur, stock["id"], "1d", ind, indicator_version, limit=400)
            intraday = _load_prices(cur, stock["id"], "5m")
            if len(intraday) >= 10:
                ind_intra = compute_indicators(
                    intraday,
                    "5m",
                    rvol_window=int(params.get("rvol_window", 20)),
                    sr_lookback=int(params.get("support_resistance_lookback", 20)),
                )
                _store_indicators(cur, stock["id"], "5m", ind_intra, indicator_version, limit=None)
            processed += 1

        tradeable = [s for s in stocks if s["tier"] != "index"]
        scored = _compute_scores(cur, tradeable, config, params, indicator_version)
        snapshot_count = _build_snapshot(cur)

        cur.execute(
            """
            update data_ingestion_runs
            set finished_at = now(), status = 'success', rows_valid = %s, details_json = %s
            where id = %s
            """,
            (
                scored,
                psycopg.types.json.Jsonb(
                    {"stocks_processed": processed, "scores": scored, "snapshot_stocks": snapshot_count}
                ),
                run_id,
            ),
        )
        print(
            f"Selesai: stocks={processed}, scored={scored}, snapshot_stocks={snapshot_count}, "
            f"config={config['version']}"
        )


if __name__ == "__main__":
    main()

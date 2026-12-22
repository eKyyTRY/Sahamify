from __future__ import annotations

import argparse
import time
from datetime import datetime, timezone

import psycopg

from worker.db import get_conn
from worker.providers.yahoo import YahooProvider
from worker.validate import validate_ohlcv

UPSERT_SQL = """
insert into stock_prices (
  stock_id, interval, ts, open, high, low, close, adj_close, volume,
  source, data_quality, fetched_at, is_valid, invalid_reason
) values (
  %s, %s, %s, %s, %s, %s, %s, %s, %s,
  %s, %s, %s, %s, %s
)
on conflict (stock_id, interval, ts) do update set
  open = excluded.open,
  high = excluded.high,
  low = excluded.low,
  close = excluded.close,
  adj_close = excluded.adj_close,
  volume = excluded.volume,
  source = excluded.source,
  data_quality = excluded.data_quality,
  fetched_at = excluded.fetched_at,
  is_valid = excluded.is_valid,
  invalid_reason = excluded.invalid_reason
"""


SESSION_START_MINUTE = 9 * 60
SESSION_END_MINUTE = 15 * 60 + 50  # 15:50 WIB; bar 15:45 adalah bar terakhir sesi reguler


def filter_regular_session(frame, interval: str):
    """Buang bar intraday di luar sesi reguler BEI (pre/post market) agar tidak mengotori VWAP dan RVOL."""
    if interval == "1d" or frame.empty:
        return frame
    wib = frame["ts"].dt.tz_convert("Asia/Jakarta")
    minutes = wib.dt.hour * 60 + wib.dt.minute
    mask = (minutes >= SESSION_START_MINUTE) & (minutes < SESSION_END_MINUTE)
    return frame.loc[mask].reset_index(drop=True)


def _rows(stock_id: str, interval: str, frame, source: str, quality: str, is_valid: bool):
    fetched_at = datetime.now(timezone.utc)
    rows = []
    for _, row in frame.iterrows():
        reason = None if is_valid else row.get("invalid_reason")
        adj = row.get("adj_close")
        if adj is None or (isinstance(adj, float) and adj != adj):
            adj = row["close"]
        rows.append(
            (
                stock_id,
                interval,
                row["ts"].to_pydatetime(),
                float(row["open"]),
                float(row["high"]),
                float(row["low"]),
                float(row["close"]),
                float(adj),
                int(row["volume"]),
                source,
                quality,
                fetched_at,
                bool(is_valid),
                None if reason is None else str(reason),
            )
        )
    return rows


def _store_frame(cur, stock, interval: str, raw, provider_name: str, quality: str, stats: dict) -> None:
    raw = filter_regular_session(raw, interval)
    valid, invalid = validate_ohlcv(raw, allow_zero_volume=(stock["tier"] == "index"))
    rows_valid = _rows(stock["id"], interval, valid, provider_name, quality, True)
    rows_invalid = _rows(stock["id"], interval, invalid, provider_name, quality, False)
    if rows_valid:
        cur.executemany(UPSERT_SQL, rows_valid)
    if rows_invalid:
        cur.executemany(UPSERT_SQL, rows_invalid)
    stats["fetched"] += len(raw)
    stats["valid"] += len(rows_valid)
    stats["invalid"] += len(rows_invalid)
    stats["per_symbol"][f"{stock['ticker']}:{interval}"] = {
        "rows": len(raw),
        "valid": len(rows_valid),
        "invalid": len(rows_invalid),
    }


BATCH_SIZE = 40


def main() -> None:
    parser = argparse.ArgumentParser(description="Ambil OHLCV saham BEI dari provider.")
    parser.add_argument("--daily-period", default="3y")
    parser.add_argument("--intraday-period", default="5d")
    parser.add_argument("--no-intraday", action="store_true")
    parser.add_argument("--no-daily", action="store_true", help="Lewati pengambilan data harian (hanya intraday)")
    parser.add_argument("--symbols", nargs="*", help="Batasi ke kode/ticker tertentu, mis. BBCA atau BBCA.JK")
    parser.add_argument("--sleep", type=float, default=0.4)
    args = parser.parse_args()

    provider = YahooProvider()

    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute("select id, ticker, tier from stocks where status = 'active' order by ticker")
        stocks = cur.fetchall()
        if args.symbols:
            wanted = {s.upper() for s in args.symbols}
            stocks = [
                s for s in stocks if s["ticker"].upper() in wanted or s["ticker"].split(".")[0].upper() in wanted
            ]
        if not stocks:
            print("Tidak ada saham yang cocok.")
            return

        cur.execute(
            "insert into data_ingestion_runs (job_type, provider) values ('ingest_ohlcv', %s) returning id",
            (provider.name,),
        )
        run_id = cur.fetchone()["id"]

        stats = {"fetched": 0, "valid": 0, "invalid": 0, "per_symbol": {}}
        errors: list[str] = []
        no_data: list[str] = []

        # Harian diambil per batch agar 951 emiten selesai dalam hitungan menit, bukan jam.
        daily_stocks = [] if args.no_daily else stocks
        for start in range(0, len(daily_stocks), BATCH_SIZE):
            chunk = daily_stocks[start : start + BATCH_SIZE]
            try:
                frames = provider.get_ohlcv_batch(
                    [s["ticker"] for s in chunk], interval="1d", period=args.daily_period
                )
            except Exception as exc:  # noqa: BLE001
                message = f"batch 1d #{start // BATCH_SIZE + 1}: {exc}"
                errors.append(message)
                print(f"  GAGAL {message}")
                continue
            for stock in chunk:
                frame = frames.get(stock["ticker"])
                if frame is None or frame.empty:
                    no_data.append(f"{stock['ticker']}:1d")
                    continue
                try:
                    _store_frame(cur, stock, "1d", frame, provider.name, "eod", stats)
                except Exception as exc:  # noqa: BLE001
                    message = f"{stock['ticker']} 1d: {exc}"
                    errors.append(message)
                    print(f"  GAGAL {message}")
            done = min(start + BATCH_SIZE, len(stocks))
            print(f"  harian {done}/{len(stocks)} (valid={stats['valid']}, invalid={stats['invalid']})")
            time.sleep(args.sleep)

        if not args.no_intraday:
            core = [s for s in stocks if s["tier"] == "core"]
            for stock in core:
                try:
                    raw = provider.get_ohlcv(stock["ticker"], interval="5m", period=args.intraday_period)
                    before = stats["valid"]
                    _store_frame(cur, stock, "5m", raw, provider.name, "delayed_15m", stats)
                    print(f"  {stock['ticker']} 5m: {stats['valid'] - before} valid")
                except Exception as exc:  # noqa: BLE001 - kegagalan per simbol dicatat dan dilanjutkan
                    message = f"{stock['ticker']} 5m: {exc}"
                    errors.append(message)
                    print(f"  GAGAL {message}")
                time.sleep(args.sleep)

        status = "success" if not errors else ("partial" if stats["valid"] > 0 else "failed")
        cur.execute(
            """
            update data_ingestion_runs
            set finished_at = now(), status = %s, rows_fetched = %s, rows_valid = %s,
                rows_invalid = %s, error_message = %s, details_json = %s
            where id = %s
            """,
            (
                status,
                stats["fetched"],
                stats["valid"],
                stats["invalid"],
                "; ".join(errors)[:2000] if errors else None,
                psycopg.types.json.Jsonb(
                    {
                        "per_symbol": stats["per_symbol"],
                        "errors": errors[:100],
                        "no_data": no_data[:300],
                        "no_data_count": len(no_data),
                    }
                ),
                run_id,
            ),
        )
        print(
            f"Selesai: status={status}, fetched={stats['fetched']}, valid={stats['valid']}, "
            f"invalid={stats['invalid']}, no_data={len(no_data)}, errors={len(errors)}"
        )


if __name__ == "__main__":
    main()

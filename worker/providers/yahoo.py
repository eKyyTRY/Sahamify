from __future__ import annotations

import time

import pandas as pd
import yfinance as yf

from worker.providers.base import ProviderCapabilities

NORMALIZED_COLUMNS = ["ts", "open", "high", "low", "close", "adj_close", "volume"]


class YahooProvider:
    """Sumber data tahap awal. Data BEI di Yahoo bersifat delayed, bukan real-time."""

    name = "yahoo"

    def capabilities(self) -> ProviderCapabilities:
        return ProviderCapabilities(
            intervals={
                "1m": "7d",
                "5m": "60d",
                "15m": "60d",
                "30m": "60d",
                "1h": "730d",
                "1d": "max",
            },
            supports_quote=False,
            default_delay_minutes=15,
        )

    def get_quote(self, symbol: str) -> dict | None:
        return None

    def get_ohlcv(self, symbol: str, interval: str = "1d", period: str = "3y") -> pd.DataFrame:
        caps = self.capabilities()
        if interval not in caps.intervals:
            raise ValueError(f"Interval {interval} tidak didukung provider {self.name}")

        last_error: Exception | None = None
        for attempt in range(3):
            try:
                raw = yf.download(
                    symbol,
                    period=period,
                    interval=interval,
                    progress=False,
                    auto_adjust=False,
                    threads=False,
                )
                frame = self._normalize(raw, interval)
                if not frame.empty:
                    return frame
                last_error = ValueError(f"Data kosong untuk {symbol}")
            except Exception as exc:  # noqa: BLE001 - error jaringan/provider perlu dicatat
                last_error = exc
            time.sleep(1.5 * (attempt + 1))

        raise RuntimeError(f"Gagal mengambil {symbol}: {last_error}")

    def get_ohlcv_batch(self, symbols: list[str], interval: str = "1d", period: str = "3y") -> dict[str, pd.DataFrame]:
        """Ambil beberapa simbol sekaligus. Simbol tanpa data dilewati, bukan dianggap error."""
        caps = self.capabilities()
        if interval not in caps.intervals:
            raise ValueError(f"Interval {interval} tidak didukung provider {self.name}")
        if not symbols:
            return {}

        last_error: Exception | None = None
        for attempt in range(3):
            try:
                raw = yf.download(
                    symbols,
                    period=period,
                    interval=interval,
                    progress=False,
                    auto_adjust=False,
                    threads=False,
                    group_by="column",
                )
                if raw is None or raw.empty:
                    last_error = ValueError("Data batch kosong")
                else:
                    out: dict[str, pd.DataFrame] = {}
                    multi = isinstance(raw.columns, pd.MultiIndex)
                    for symbol in symbols:
                        if multi:
                            level = 1 if symbol in raw.columns.get_level_values(1) else 0
                            if symbol not in raw.columns.get_level_values(level):
                                continue
                            sub = raw.xs(symbol, axis=1, level=level, drop_level=True).copy()
                        else:
                            sub = raw.copy()
                        if sub.empty:
                            continue
                        frame = self._normalize(sub, interval)
                        if not frame.empty:
                            out[symbol] = frame
                    if out:
                        return out
                    last_error = ValueError("Data batch kosong setelah normalisasi")
            except Exception as exc:  # noqa: BLE001 - error jaringan/provider perlu dicatat
                last_error = exc
            time.sleep(1.5 * (attempt + 1))

        raise RuntimeError(f"Gagal mengambil batch: {last_error}")

    def _normalize(self, raw: pd.DataFrame, interval: str) -> pd.DataFrame:
        if raw is None or raw.empty:
            return pd.DataFrame(columns=NORMALIZED_COLUMNS)

        frame = raw.copy()
        if isinstance(frame.columns, pd.MultiIndex):
            frame.columns = frame.columns.get_level_values(0)
        frame = frame.reset_index()

        ts_col = None
        for candidate in ("Datetime", "Date", "index"):
            if candidate in frame.columns:
                ts_col = candidate
                break
        if ts_col is None:
            raise ValueError("Kolom waktu tidak ditemukan pada data provider")

        frame = frame.rename(
            columns={
                ts_col: "ts",
                "Open": "open",
                "High": "high",
                "Low": "low",
                "Close": "close",
                "Adj Close": "adj_close",
                "Volume": "volume",
            }
        )

        ts = pd.to_datetime(frame["ts"])
        if ts.dt.tz is None:
            ts = ts.dt.tz_localize("Asia/Jakarta")
        frame["ts"] = ts.dt.tz_convert("UTC")

        for col in ("open", "high", "low", "close", "adj_close", "volume"):
            if col not in frame.columns:
                frame[col] = pd.NA
            frame[col] = pd.to_numeric(frame[col], errors="coerce")

        if frame["adj_close"].isna().all():
            frame["adj_close"] = frame["close"]

        frame = frame[NORMALIZED_COLUMNS].dropna(subset=["ts", "open", "high", "low", "close"])
        frame = frame.sort_values("ts").drop_duplicates(subset=["ts"], keep="last")
        frame = frame.reset_index(drop=True)
        frame.attrs["source"] = self.name
        frame.attrs["data_quality"] = "eod" if interval == "1d" else "delayed_15m"
        return frame

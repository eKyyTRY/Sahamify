from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

import pandas as pd


@dataclass(frozen=True)
class ProviderCapabilities:
    intervals: dict[str, str]
    supports_quote: bool
    default_delay_minutes: int


class MarketDataProvider(Protocol):
    name: str

    def capabilities(self) -> ProviderCapabilities: ...

    def get_ohlcv(self, symbol: str, interval: str = "1d", period: str = "3y") -> pd.DataFrame: ...

    def get_quote(self, symbol: str) -> dict | None: ...

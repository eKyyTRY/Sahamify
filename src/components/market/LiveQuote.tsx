"use client";

import { useCallback, useEffect, useState } from "react";

import { PriceChange } from "@/components/market/PriceChange";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import { formatNumber } from "@/lib/format";
import { isIdxMarketOpen } from "@/lib/market";
import type { MarketMeta } from "@/lib/types";

type Quote = {
  ticker: string;
  price: number;
  previous_close: number | null;
  change_pct: number | null;
  meta: MarketMeta;
};

type QuoteResponse = {
  data?: (Quote | { ticker: string; error: string })[];
};

const POLL_MS = 15_000;

export function LiveQuote({ ticker, label }: { ticker: string; label?: string }) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/quotes?symbols=${encodeURIComponent(ticker)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("request gagal");
      const body = (await response.json()) as QuoteResponse;
      const first = body.data?.[0];
      if (first && "price" in first && typeof first.price === "number") {
        setQuote(first);
        setFailed(false);
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [ticker]);

  useEffect(() => {
    let active = true;
    const run = () => {
      if (active) void load();
    };
    run();
    const timer = setInterval(() => {
      if (isIdxMarketOpen() && document.visibilityState === "visible") run();
    }, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [load]);

  const marketOpen = isIdxMarketOpen();

  return (
    <div className="rounded-lg border border-line bg-card px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">{label ?? `Harga terbaru ${ticker}`}</p>
        {quote ? <DataFreshnessBadge meta={quote.meta} /> : null}
      </div>
      {quote ? (
        <div className="mt-1 flex flex-wrap items-baseline gap-3">
          <span className="num text-xl font-semibold text-fg">{formatNumber(quote.price, 2)}</span>
          <PriceChange value={quote.change_pct} />
          <span className="text-xs text-muted">
            {marketOpen ? "Diperbarui tiap 15 detik selama jam bursa." : "Pasar tutup; ini harga terakhir yang tersedia."}
          </span>
        </div>
      ) : loading ? (
        <p className="mt-1 text-xs text-muted">Memuat harga terbaru...</p>
      ) : failed ? (
        <p className="mt-1 text-xs text-muted">
          Harga terbaru belum dapat diambil dari penyedia data. Data penutupan di halaman ini tetap berlaku.
        </p>
      ) : null}
    </div>
  );
}

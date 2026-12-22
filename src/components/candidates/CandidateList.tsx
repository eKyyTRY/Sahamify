"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { PriceChange } from "@/components/market/PriceChange";
import { CategoryBadge } from "@/components/ui/CategoryBadge";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import type { BuyCandidate } from "@/lib/candidates";
import { formatNumber, formatPercent, formatRatio, formatRupiah } from "@/lib/format";
import { isIdxMarketOpen } from "@/lib/market";
import type { MarketMeta } from "@/lib/types";

type Quote = {
  ticker: string;
  price: number;
  previous_close: number | null;
  change_pct: number | null;
  meta: MarketMeta;
};

const QUOTE_POLL_MS = 60_000;

function PlanItem({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-md border border-line bg-bg px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-muted">{label}</p>
      <p className="num mt-0.5 text-sm font-semibold text-fg">{value}</p>
      {hint ? <p className="num mt-0.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function CandidateList({ candidates }: { candidates: BuyCandidate[] }) {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const tickers = useMemo(() => candidates.map((candidate) => candidate.row.code), [candidates]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (tickers.length === 0) return;
      try {
        const response = await fetch(`/api/quotes?symbols=${encodeURIComponent(tickers.join(","))}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const body = (await response.json()) as { data?: (Quote | { ticker: string; error: string })[] };
        const next: Record<string, Quote> = {};
        for (const item of body.data ?? []) {
          if (item && "price" in item && typeof item.price === "number") {
            next[item.ticker] = item;
          }
        }
        if (active) setQuotes(next);
      } catch {
        // Biarkan harga penutupan tetap tampil bila endpoint quote gagal.
      }
    };
    void load();
    const timer = setInterval(() => {
      if (isIdxMarketOpen() && document.visibilityState === "visible") void load();
    }, QUOTE_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [tickers]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {candidates.map((candidate) => {
        const { row, plan, reasons, cautions } = candidate;
        const metrics = row.breakdown.metrics;
        const live = quotes[row.code];
        return (
          <article key={row.ticker} className="flex flex-col gap-3 rounded-lg border border-line bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <span className="num mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-soft text-xs font-semibold text-fg">
                  {candidate.rank}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/stocks/${row.code}`}
                      className="num text-lg font-semibold text-fg hover:text-accent hover:underline"
                    >
                      {row.code}
                    </Link>
                    <CategoryBadge category={row.category} />
                  </div>
                  <p className="mt-0.5 text-sm text-muted">{row.name}</p>
                  <p className="text-xs text-muted">{row.sector}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-wide text-muted">Skor</p>
                <p className="num text-2xl font-semibold text-fg">{formatNumber(row.score, 2)}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-3 border-y border-line py-2.5">
              <span className="text-xs text-muted">Penutupan</span>
              <span className="num text-base font-semibold text-fg">{formatRupiah(metrics.close)}</span>
              <PriceChange value={metrics.change_pct} />
              <span className="text-xs text-muted">
                RVOL {metrics.rvol === null ? "-" : `${formatRatio(metrics.rvol, 2)}x`}
              </span>
              <span className="text-xs text-muted">
                RSI {metrics.rsi14 === null ? "-" : formatNumber(metrics.rsi14, 1)}
              </span>
            </div>

            {live ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-bg px-3 py-2 text-xs text-muted">
                <span className="font-medium text-fg">Harga terbaru</span>
                <span className="num text-sm font-semibold text-fg">{formatRupiah(live.price)}</span>
                <PriceChange value={live.change_pct} />
                <DataFreshnessBadge meta={live.meta} />
              </div>
            ) : null}

            <div>
              <p className="text-xs font-medium text-fg">Kenapa masuk daftar</p>
              <ul className="mt-1.5 flex flex-col gap-1 text-xs leading-relaxed text-muted">
                {reasons.slice(0, 5).map((reason) => (
                  <li key={reason} className="flex gap-2">
                    <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {cautions.length > 0 ? (
              <div>
                <p className="text-xs font-medium text-warn">Perlu diwaspadai</p>
                <ul className="mt-1.5 flex flex-col gap-1 text-xs leading-relaxed text-warn">
                  {cautions.slice(0, 3).map((caution) => (
                    <li key={caution} className="flex gap-2">
                      <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-warn" />
                      <span>{caution}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div>
              <p className="text-xs font-medium text-fg">Level referensi (bukan instruksi beli)</p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                <PlanItem label="Entry" value={formatRupiah(plan.entry)} hint="Acuan harga penutupan" />
                <PlanItem
                  label="Stop loss"
                  value={formatRupiah(plan.stop_loss)}
                  hint={`${formatPercent(plan.stop_pct, 1)}${plan.sl_basis === "support" ? " · bawah support" : " · 1,5x ATR"}`}
                />
                <PlanItem
                  label="Target"
                  value={formatRupiah(plan.take_profit)}
                  hint={`${formatPercent(plan.target_pct, 1)}${plan.tp_basis === "resistance" ? " · resistance" : " · 2x risiko"}`}
                />
              </div>
              <p className="mt-2 text-xs text-muted">
                RR bersih <span className="num text-fg">{formatRatio(plan.rr_net, 2)} : 1</span> setelah estimasi biaya
                dan slippage (gross {formatRatio(plan.rr_gross, 2)} : 1).
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link
                href={`/stocks/${row.code}`}
                className="text-sm font-medium text-accent hover:underline"
              >
                Lihat analisis lengkap {row.code} →
              </Link>
              <Link
                href={`/tanya-ai`}
                className="text-xs text-muted hover:text-fg hover:underline"
              >
                Hitung lot aman lewat Tanya AI
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";

import { AiAssistant } from "@/components/ai/AiAssistant";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { formatNumber, formatPercent, formatRatio, formatRupiah, formatWibDateTime } from "@/lib/format";
import { REGIME_LABEL } from "@/lib/market";
import { getLatestBacktest } from "@/lib/queries";
import type { BacktestMetrics, BacktestResult } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Backtest Mode B | CekSaham",
  description: "Hasil backtest beli sore, jual pagi berikutnya setelah biaya dan slippage.",
};

const GATE_LABEL: Record<string, string> = {
  oos_profit_factor_gt_1_3: "Profit factor out-of-sample > 1,3",
  oos_net_return_positive: "Net return out-of-sample positif",
  oos_max_drawdown_lt_15_pct: "Max drawdown out-of-sample < 15%",
  positive_in_at_least_2_regimes: "Profit di minimal 2 regime pasar (OOS)",
  not_concentrated: "Tidak terkonsentrasi (satu saham ≤ 40% profit, ≥ 5 saham profit)",
  significant_sample: "Sampel out-of-sample ≥ 30 trade",
};

const METRIC_ROWS: {
  label: string;
  key: keyof BacktestMetrics;
  format: (value: number | null) => string;
}[] = [
  { label: "Total trade", key: "total_trades", format: (v) => formatNumber(v) },
  { label: "Win rate", key: "win_rate_pct", format: (v) => plainPercent(v) },
  { label: "Profit factor", key: "profit_factor", format: (v) => formatRatio(v, 2) },
  { label: "Net return", key: "net_return_pct", format: (v) => formatPercent(v) },
  {
    label: "Max drawdown",
    key: "max_drawdown_pct",
    format: (v) =>
      v === null || v === undefined || !Number.isFinite(v)
        ? "-"
        : `-${Math.abs(v).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`,
  },
  { label: "Net P/L", key: "net_pnl", format: (v) => formatRupiah(v) },
  { label: "Rata-rata profit", key: "avg_profit", format: (v) => formatRupiah(v) },
  { label: "Rata-rata rugi", key: "avg_loss", format: (v) => formatRupiah(v) },
  { label: "Total biaya", key: "total_fees", format: (v) => formatRupiah(v) },
  { label: "Sharpe (tahunan)", key: "sharpe", format: (v) => formatRatio(v, 2) },
];

function pct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return `${(value * 100).toLocaleString("id-ID", { maximumFractionDigits: 3 })}%`;
}

function plainPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return `${value.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function EquityCurve({ points }: { points: { date: string; equity: number }[] }) {
  if (points.length < 2) return null;
  const width = 640;
  const height = 120;
  const values = points.map((p) => p.equity);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (points.length - 1);
  const coords = points
    .map((p, i) => `${(i * step).toFixed(1)},${(height - ((p.equity - min) / span) * (height - 12) - 6).toFixed(1)}`)
    .join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  return (
    <figure className="mt-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Kurva ekuitas dari ${formatRupiah(first.equity)} pada ${first.date} menjadi ${formatRupiah(last.equity)} pada ${last.date}`}
      >
        <polyline points={coords} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-muted">
        <span>
          {first.date} · {formatRupiah(first.equity)}
        </span>
        <span>
          {last.date} · {formatRupiah(last.equity)}
        </span>
      </figcaption>
    </figure>
  );
}

function MetricTable({ result }: { result: BacktestResult }) {
  const columns: { label: string; metrics: BacktestMetrics; note: string }[] = [
    {
      label: "In-sample",
      metrics: result.metrics.in_sample,
      note: `${result.period_start ?? "-"} s/d ${result.split_date ?? "-"}`,
    },
    {
      label: "Out-of-sample",
      metrics: result.metrics.out_of_sample,
      note: `${result.split_date ?? "-"} s/d ${result.period_end ?? "-"}`,
    },
    {
      label: "Keseluruhan",
      metrics: result.metrics.overall,
      note: `${result.period_start ?? "-"} s/d ${result.period_end ?? "-"}`,
    },
  ];
  return (
    <div className="table-scroll rounded-lg border border-line bg-card">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="px-4 py-2.5 font-medium">Metrik</th>
            {columns.map((col) => (
              <th key={col.label} className="px-4 py-2.5 text-right font-medium">
                <span className="block text-fg">{col.label}</span>
                <span className="num block text-[11px] font-normal text-faint">{col.note}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {METRIC_ROWS.map((row) => (
            <tr key={row.key} className="border-b border-line/60 last:border-0">
              <td className="px-4 py-2 text-muted">{row.label}</td>
              {columns.map((col) => {
                const value = col.metrics[row.key];
                return (
                  <td key={col.label} className="num px-4 py-2 text-right text-fg">
                    {row.format(typeof value === "number" ? value : null)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RegimeTable({ result }: { result: BacktestResult }) {
  const regimes = Array.from(
    new Set([...Object.keys(result.metrics.per_regime_oos), ...Object.keys(result.metrics.per_regime)]),
  ).sort();
  if (regimes.length === 0) {
    return <p className="text-sm text-muted">Belum ada trade untuk dikelompokkan per regime.</p>;
  }
  return (
    <div className="table-scroll rounded-lg border border-line bg-card">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="px-4 py-2.5 font-medium">Regime IHSG</th>
            <th className="px-4 py-2.5 text-right font-medium">Trade OOS</th>
            <th className="px-4 py-2.5 text-right font-medium">Win rate OOS</th>
            <th className="px-4 py-2.5 text-right font-medium">PF OOS</th>
            <th className="px-4 py-2.5 text-right font-medium">Net P/L OOS</th>
            <th className="px-4 py-2.5 text-right font-medium">Trade total</th>
            <th className="px-4 py-2.5 text-right font-medium">Net P/L total</th>
          </tr>
        </thead>
        <tbody>
          {regimes.map((regime) => {
            const oos = result.metrics.per_regime_oos[regime];
            const all = result.metrics.per_regime[regime];
            return (
              <tr key={regime} className="border-b border-line/60 last:border-0">
                <td className="px-4 py-2 text-fg">{REGIME_LABEL[regime] ?? "Tidak diketahui"}</td>
                <td className="num px-4 py-2 text-right text-fg">{formatNumber(oos?.total_trades)}</td>
                <td className="num px-4 py-2 text-right text-fg">{plainPercent(oos?.win_rate_pct)}</td>
                <td className="num px-4 py-2 text-right text-fg">{formatRatio(oos?.profit_factor, 2)}</td>
                <td className={`num px-4 py-2 text-right ${(oos?.net_pnl ?? 0) >= 0 ? "text-up" : "text-down"}`}>
                  {formatRupiah(oos?.net_pnl)}
                </td>
                <td className="num px-4 py-2 text-right text-fg">{formatNumber(all?.total_trades)}</td>
                <td className={`num px-4 py-2 text-right ${(all?.net_pnl ?? 0) >= 0 ? "text-up" : "text-down"}`}>
                  {formatRupiah(all?.net_pnl)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TradesTable({ result }: { result: BacktestResult }) {
  const trades = result.trades.slice(-60).reverse();
  if (trades.length === 0) {
    return <p className="text-sm text-muted">Tidak ada trade yang memenuhi filter pada periode ini.</p>;
  }
  return (
    <div className="table-scroll rounded-lg border border-line bg-card">
      <table className="w-full min-w-[820px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="px-3 py-2.5 font-medium">Saham</th>
            <th className="px-3 py-2.5 font-medium">Beli</th>
            <th className="px-3 py-2.5 font-medium">Jual</th>
            <th className="px-3 py-2.5 text-right font-medium">Harga beli</th>
            <th className="px-3 py-2.5 text-right font-medium">Harga jual</th>
            <th className="px-3 py-2.5 text-right font-medium">Lot</th>
            <th className="px-3 py-2.5 text-right font-medium">P/L bersih</th>
            <th className="px-3 py-2.5 text-right font-medium">Return</th>
            <th className="px-3 py-2.5 font-medium">Keluar</th>
            <th className="px-3 py-2.5 font-medium">Regime</th>
          </tr>
        </thead>
        <tbody>
          {trades.map((trade) => (
            <tr key={`${trade.ticker}-${trade.entry_date}`} className="border-b border-line/60 last:border-0">
              <td className="px-3 py-2">
                <Link href={`/stocks/${trade.ticker}`} className="font-medium text-fg hover:text-accent">
                  {trade.ticker}
                </Link>
              </td>
              <td className="num px-3 py-2 text-muted">
                {trade.entry_date}
                {trade.entry_time ? <span className="block text-[11px] text-faint">{trade.entry_time} WIB</span> : null}
              </td>
              <td className="num px-3 py-2 text-muted">
                {trade.exit_date}
                {trade.exit_time ? <span className="block text-[11px] text-faint">{trade.exit_time} WIB</span> : null}
              </td>
              <td className="num px-3 py-2 text-right text-fg">{formatRupiah(trade.entry_price)}</td>
              <td className="num px-3 py-2 text-right text-fg">{formatRupiah(trade.exit_price)}</td>
              <td className="num px-3 py-2 text-right text-muted">{formatNumber(trade.lots)}</td>
              <td className={`num px-3 py-2 text-right ${trade.net_pnl >= 0 ? "text-up" : "text-down"}`}>
                {formatRupiah(trade.net_pnl)}
              </td>
              <td className={`num px-3 py-2 text-right ${(trade.return_pct ?? 0) >= 0 ? "text-up" : "text-down"}`}>
                {formatPercent(trade.return_pct)}
              </td>
              <td className="px-3 py-2 text-xs text-muted">
                {trade.exit_reason === "arb_close"
                  ? "ARB → tutup"
                  : trade.exit_reason === "close"
                    ? "Penutupan sore"
                    : trade.exit_reason === "close_fallback"
                      ? "Penutupan (bar terakhir)"
                      : "Pembukaan"}
              </td>
              <td className="px-3 py-2 text-xs text-muted">{REGIME_LABEL[trade.regime] ?? (trade.regime === "unknown" ? "Tidak diketahui" : "-")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type BacktestSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function ModeTabs({ mode }: { mode: "morning" | "overnight" }) {
  const tabs = [
    { key: "morning" as const, href: "/backtest?mode=morning", label: "Mode A · Beli Pagi, Jual Sore" },
    { key: "overnight" as const, href: "/backtest?mode=overnight", label: "Mode B · Beli Sore, Jual Pagi" },
  ];
  return (
    <nav aria-label="Pilih mode backtest" className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const active = tab.key === mode;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
              active
                ? "border-accent bg-soft font-medium text-fg"
                : "border-line bg-card text-muted hover:bg-soft hover:text-fg"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

async function BacktestContent({ searchParams }: { searchParams: Promise<BacktestSearchParams> }) {
  const params = await searchParams;
  const mode = firstParam(params.mode) === "overnight" ? "overnight" : "morning";
  const strategyMode = mode === "morning" ? "morning_intraday" : "overnight_close_to_open";
  const result = await getLatestBacktest(strategyMode);
  if (!result) {
    const isMorning = mode === "morning";
    return (
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-3">
          <ModeTabs mode={mode} />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-accent">
              {isMorning ? "Mode A · Intraday" : "Mode B · Overnight"}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
              {isMorning ? "Backtest Beli Pagi, Jual Sore" : "Backtest Beli Sore, Jual Pagi"}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              {isMorning
                ? "Beli pagi setelah sinyal 10:15 WIB, jual sore di penutupan bar 15:30 WIB pada hari yang sama."
                : "Beli di penutupan (sore), jual di pembukaan (pagi) hari berikutnya."}
            </p>
          </div>
        </header>
        <EmptyState
          title="Belum ada hasil backtest untuk mode ini"
          description={
            isMorning
              ? "Jalankan npm run worker:ingest -- --no-daily --intraday-period 60d lalu npm run worker:backtest -- --mode morning."
              : "Jalankan npm run worker:ingest lalu npm run worker:backtest -- --mode overnight."
          }
        />
      </div>
    );
  }

  const { strategy, metrics } = result;
  const gates = Object.entries(metrics.gates).filter(([key]) => key !== "all_passed");
  const allPassed = Boolean(metrics.gates.all_passed);
  const concentration = metrics.concentration;

  const isMorning = mode === "morning";
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <ModeTabs mode={mode} />
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-accent">
            {isMorning ? "Mode A · Intraday" : "Mode B · Overnight"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
            {isMorning ? "Backtest Beli Pagi, Jual Sore" : "Backtest Beli Sore, Jual Pagi"}
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
            {strategy.label}.{" "}
            {isMorning
              ? "Sinyal memakai bar 5m sampai penutupan bar sinyal, entry di pembukaan bar berikutnya dengan slippage, exit di penutupan bar sore hari yang sama."
              : "Sinyal memakai data harian sampai penutupan t, entry di penutupan t dengan slippage, exit di pembukaan t+1."}{" "}
            Semua hasil dihitung setelah biaya transaksi dan slippage, bukan jaminan keuntungan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="rounded border border-line bg-card px-2 py-1">
            Periode <span className="num text-fg">{result.period_start ?? "-"}</span> s/d{" "}
            <span className="num text-fg">{result.period_end ?? "-"}</span>
          </span>
          <span className="rounded border border-line bg-card px-2 py-1">
            Sumber data:{" "}
            <span className="text-fg">
              {isMorning ? "Yahoo Finance (5m, delayed ±15 mnt)" : "Yahoo Finance (EOD)"}
            </span>
          </span>
          <span className="rounded border border-line bg-card px-2 py-1">
            Dibuat <span className="num text-fg">{formatWibDateTime(result.created_at)}</span>
          </span>
        </div>
      </header>

      <AiAssistant
        context={{ page: "backtest", mode }}
        title={`Tanya AI tentang backtest Mode ${isMorning ? "A" : "B"}`}
        suggestions={[
          "Kenapa backtest ini belum lolos gate?",
          "Jelaskan profit factor dan max drawdown hasil ini",
          "Bandingkan risiko Mode A dan Mode B",
        ]}
      />

      <section
        className={`rounded-lg border p-4 ${
          allPassed ? "border-line bg-card" : "border-warn/50 bg-warn/5"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-fg">Gate Kelayakan Strategi (PRD §10.4)</h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
              {allPassed
                ? "Semua gate terpenuhi pada data uji. Ini tetap bukan jaminan profit di masa depan."
                : "Belum semua gate terpenuhi. Strategi belum layak dijadikan dasar sinyal; anggap sebagai bukti konsep."}
            </p>
          </div>
          <span
            className={`rounded border px-2 py-1 text-xs font-medium ${
              allPassed ? "border-line bg-soft text-fg" : "border-warn/60 bg-warn/10 text-warn"
            }`}
          >
            {allPassed ? "Semua gate lolos" : "Belum lolos semua gate"}
          </span>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {gates.map(([key, passed]) => (
            <li key={key} className="flex items-start justify-between gap-3 rounded border border-line bg-card px-3 py-2 text-sm">
              <span className="text-muted">{GATE_LABEL[key] ?? key}</span>
              <span className={`shrink-0 text-xs font-medium ${passed ? "text-fg" : "text-warn"}`}>
                {passed ? "Lolos" : "Belum"}
              </span>
            </li>
          ))}
        </ul>
        {!metrics.significant ? (
          <p className="mt-3 text-xs text-warn">
            Jumlah trade out-of-sample di bawah 30 sehingga hasil belum signifikan secara statistik.
          </p>
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-fg">Perbandingan In-Sample vs Out-of-Sample</h2>
        <MetricTable result={result} />
        {metrics.equity_curve && metrics.equity_curve.length > 1 ? (
          <div className="mt-3 rounded-lg border border-line bg-card p-4">
            <h3 className="text-xs font-medium text-muted">Kurva ekuitas portofolio (modal awal {formatRupiah(strategy.capital)})</h3>
            <EquityCurve points={metrics.equity_curve} />
          </div>
        ) : null}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 text-sm font-semibold text-fg">Performa per Regime IHSG</h2>
          <RegimeTable result={result} />
        </section>
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="mb-2 text-sm font-semibold text-fg">Konfigurasi Backtest</h2>
            <dl className="grid gap-x-4 gap-y-2 rounded-lg border border-line bg-card p-4 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Modal awal</dt>
                <dd className="num text-fg">{formatRupiah(strategy.capital)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Maks posisi</dt>
                <dd className="num text-fg">{formatNumber(strategy.max_positions)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Komisi beli + levy</dt>
                <dd className="num text-fg">{pct((strategy.fees?.buy_commission ?? 0) + (strategy.fees?.levy ?? 0))}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Komisi jual + levy + pajak</dt>
                <dd className="num text-fg">
                  {pct((strategy.fees?.sell_commission ?? 0) + (strategy.fees?.levy ?? 0) + (strategy.fees?.sales_tax ?? 0))}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Slippage per sisi</dt>
                <dd className="num text-fg">{pct(strategy.slippage_pct)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Skor minimum</dt>
                <dd className="num text-fg">{formatNumber(strategy.min_score)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Min. nilai transaksi 20h</dt>
                <dd className="num text-fg">{formatRupiah(strategy.min_avg_value)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Batas partisipasi volume</dt>
                <dd className="num text-fg">{pct(strategy.max_volume_participation)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Split in-sample</dt>
                <dd className="num text-fg">{pct(strategy.train_ratio)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Titik split</dt>
                <dd className="num text-fg">{result.split_date ?? "-"}</dd>
              </div>
              {strategy.decision_time ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Sinyal (bar 5m)</dt>
                  <dd className="num text-fg">{strategy.decision_time} WIB</dd>
                </div>
              ) : null}
              {strategy.exit_time ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Exit (bar 5m)</dt>
                  <dd className="num text-fg">{strategy.exit_time} WIB</dd>
                </div>
              ) : null}
            </dl>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold text-fg">Konsentrasi Profit (Out-of-Sample)</h2>
            <dl className="grid gap-x-4 gap-y-2 rounded-lg border border-line bg-card p-4 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Saham diperdagangkan</dt>
                <dd className="num text-fg">{formatNumber(concentration.distinct_tickers)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Saham profit</dt>
                <dd className="num text-fg">{formatNumber(concentration.profitable_tickers)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Saham profit terbesar</dt>
                <dd className="num text-fg">{concentration.top_ticker ?? "-"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Porsi saham teratas</dt>
                <dd className="num text-fg">{pct(concentration.top_ticker_profit_share)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Porsi 5 saham teratas</dt>
                <dd className="num text-fg">{pct(concentration.top5_profit_share)}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      <section>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-fg">
            Daftar Trade Terbaru{" "}
            <span className="font-normal text-muted">
              (60 dari {formatNumber(result.trades.length)} trade)
            </span>
          </h2>
          <Link
            href={`/api/backtests/${result.id}`}
            className="text-xs text-accent hover:underline"
            prefetch={false}
          >
            Unduh JSON hasil lengkap
          </Link>
        </div>
        <TradesTable result={result} />
      </section>

      <section className="rounded-lg border border-line bg-card p-4 text-xs leading-relaxed text-muted">
        <h2 className="text-sm font-semibold text-fg">Catatan Metodologi</h2>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          {metrics.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
          <li>
            Hasil masa lalu tidak menjamin hasil masa depan. Gate yang belum lolos berarti strategi belum layak
            dijadikan dasar sinyal transaksi.
          </li>
        </ul>
      </section>
    </div>
  );
}

export default function BacktestPage({
  searchParams,
}: {
  searchParams: Promise<BacktestSearchParams>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BacktestContent searchParams={searchParams} />
    </Suspense>
  );
}

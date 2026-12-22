import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AiAssistant } from "@/components/ai/AiAssistant";
import { LiveQuote } from "@/components/market/LiveQuote";
import { PriceChange } from "@/components/market/PriceChange";
import { ScoreBreakdown } from "@/components/stock/ScoreBreakdown";
import { Sparkline } from "@/components/stock/Sparkline";
import { StockChart } from "@/components/stock/StockChart";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import {
  formatRatio,
  formatRupiah,
  formatVolume,
  formatWibDate,
  formatWibDateTime,
  formatWibTime,
} from "@/lib/format";
import { getActiveScoringConfig, getChartData, getStockDetail } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = { ticker: string };
type Search = { interval?: string | string[] };

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { ticker } = await params;
  const code = decodeURIComponent(ticker).replace(/\.JK$/i, "").toUpperCase();
  return { title: `${code} - Analisis Saham` };
}

function rsiZone(value: number | null): string {
  if (value === null) return "Data belum cukup";
  if (value >= 70) return "Zona overbought";
  if (value <= 30) return "Zona oversold";
  return "Zona netral";
}

function IndicatorCard({
  label,
  value,
  hint,
  children,
}: {
  label: string;
  value: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-line bg-bg p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="num mt-1 text-lg font-semibold text-fg">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}

export default async function StockDetailPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Search>;
}) {
  const { ticker } = await params;
  const search = await searchParams;
  const interval = first(search.interval) === "5m" ? "5m" : "1d";

  const detail = await getStockDetail(ticker);
  if (!detail) notFound();

  const [chart, config] = await Promise.all([
    getChartData(detail.stock.id, interval, interval === "5m" ? 150 : 180),
    getActiveScoringConfig(),
  ]);

  const latestIndicator =
    chart.indicators.length > 0
      ? chart.indicators[chart.indicators.length - 1]
      : detail.latest_indicator;
  const rsiSeries = chart.indicators.slice(-60).map((point) => point.rsi14);
  const macdSeries = chart.indicators.slice(-60).map((point) => point.macd_hist);
  const price = detail.latest_price;
  const dailyLevels = detail.latest_indicator;
  const chartMeta = chart.meta;

  const vwapValue =
    interval === "5m"
      ? (latestIndicator?.vwap ?? null)
      : (detail.latest_intraday_vwap?.vwap ?? null);
  const vwapHint =
    interval === "5m"
      ? latestIndicator
        ? `Bar 5 menit ${formatWibTime(latestIndicator.ts)} WIB`
        : "Data intraday belum cukup"
      : detail.latest_intraday_vwap
        ? `VWAP 5m terakhir, ${formatWibDateTime(detail.latest_intraday_vwap.ts)}`
        : "Tidak tersedia di data harian";

  const fundamentalFields: { label: string; value: string }[] = detail.fundamentals
    ? [
        { label: "PER", value: formatRatio(detail.fundamentals.per, 2) },
        { label: "PBV", value: formatRatio(detail.fundamentals.pbv, 2) },
        { label: "ROE", value: `${formatRatio(detail.fundamentals.roe, 2)}%` },
        { label: "ROA", value: `${formatRatio(detail.fundamentals.roa, 2)}%` },
        { label: "DER", value: formatRatio(detail.fundamentals.der, 2) },
        { label: "EPS", value: formatRatio(detail.fundamentals.eps, 2) },
        { label: "NPM", value: `${formatRatio(detail.fundamentals.npm, 2)}%` },
        { label: "Current Ratio", value: formatRatio(detail.fundamentals.current_ratio, 2) },
      ]
    : [];

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <nav aria-label="Breadcrumb" className="text-xs text-muted">
          <Link href="/scanner" className="hover:text-fg hover:underline">
            Scanner
          </Link>
          <span aria-hidden="true" className="mx-2">
            /
          </span>
          <span className="num text-fg">{detail.stock.code}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="num text-2xl font-semibold tracking-tight text-fg">{detail.stock.code}</h1>
              <span className="rounded border border-line bg-soft px-2 py-0.5 text-xs text-muted">
                {detail.stock.sector}
              </span>
              <span className="rounded border border-line bg-card px-2 py-0.5 text-xs text-muted">
                Tier {detail.stock.tier}
              </span>
              {detail.stock.status !== "active" ? (
                <span className="rounded border border-warn/60 bg-warn/10 px-2 py-0.5 text-xs text-warn">
                  Status {detail.stock.status}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted">{detail.stock.name}</p>
          </div>
          <DataFreshnessBadge meta={detail.meta} />
        </div>

        {price ? (
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="num text-3xl font-semibold text-fg">{formatRupiah(price.close)}</span>
            <PriceChange value={price.change_pct} className="text-base" />
            <span className="text-xs text-muted">
              Penutupan {formatWibDate(price.ts)} · Volume {formatVolume(price.volume)} lembar
            </span>
          </div>
        ) : (
          <p className="rounded-md border border-warn/50 bg-warn/10 px-3 py-2 text-sm text-warn">
            Data harga harian belum tersedia untuk saham ini.
          </p>
        )}
      </header>

      <LiveQuote ticker={detail.stock.code} label={`Harga terbaru ${detail.stock.code}`} />

      <AiAssistant
        context={{ page: "stock", ticker: detail.stock.code }}
        title={`Tanya AI tentang ${detail.stock.code}`}
        suggestions={[
          `Jelaskan skor ${detail.stock.code} dan komponennya`,
          `Di mana level support dan resistance ${detail.stock.code}?`,
          `Hitung lot aman untuk ${detail.stock.code} dengan modal Rp10 juta dan stop loss 5%`,
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-md border border-line bg-card p-1">
          <Link
            href={`/stocks/${detail.stock.code}?interval=1d`}
            aria-current={interval === "1d" ? "page" : undefined}
            className={`rounded px-3 py-1.5 text-sm transition-colors ${
              interval === "1d" ? "bg-soft font-medium text-fg" : "text-muted hover:text-fg"
            }`}
          >
            Harian
          </Link>
          <Link
            href={`/stocks/${detail.stock.code}?interval=5m`}
            aria-current={interval === "5m" ? "page" : undefined}
            className={`rounded px-3 py-1.5 text-sm transition-colors ${
              interval === "5m" ? "bg-soft font-medium text-fg" : "text-muted hover:text-fg"
            }`}
          >
            5 menit
          </Link>
        </div>
        {interval === "5m" && chartMeta ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Arsip intraday 5 menit dari Yahoo Finance bersifat delayed.</span>
            <DataFreshnessBadge meta={chartMeta} />
          </div>
        ) : null}
      </div>

      <StockChart
        ticker={detail.stock.code}
        interval={interval}
        bars={chart.bars}
        indicators={chart.indicators}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <section className="rounded-lg border border-line bg-card">
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-fg">
                Indikator Terkini ({interval === "5m" ? "5 menit" : "harian"})
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Nilai dari bar terakhir yang tersedia. Indikator bukan sinyal beli atau jual.
              </p>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              <IndicatorCard
                label="RSI 14"
                value={formatRatio(latestIndicator?.rsi14, 1)}
                hint={rsiZone(latestIndicator?.rsi14 ?? null)}
              >
                <Sparkline values={rsiSeries} />
              </IndicatorCard>
              <IndicatorCard
                label="RSI 7"
                value={formatRatio(latestIndicator?.rsi7, 1)}
                hint={rsiZone(latestIndicator?.rsi7 ?? null)}
              />
              <IndicatorCard
                label="MACD Histogram"
                value={formatRatio(latestIndicator?.macd_hist, 2)}
                hint={
                  latestIndicator?.macd_hist === null || latestIndicator?.macd_hist === undefined
                    ? "Data belum cukup"
                    : latestIndicator.macd_hist > 0
                      ? "Momentum positif"
                      : "Momentum negatif"
                }
              >
                <Sparkline values={macdSeries} />
              </IndicatorCard>
              <IndicatorCard
                label="RVOL"
                value={
                  latestIndicator?.rvol === null || latestIndicator?.rvol === undefined
                    ? "-"
                    : `${formatRatio(latestIndicator.rvol, 2)}x`
                }
                hint={
                  interval === "5m"
                    ? "Volume kumulatif dibanding jam yang sama hari sebelumnya"
                    : "Volume dibanding rata-rata 20 hari sebelumnya"
                }
              />
              <IndicatorCard
                label="ATR 14"
                value={formatRupiah(latestIndicator?.atr14)}
                hint="Rentang volatilitas rata-rata per bar"
              />
              <IndicatorCard
                label="Volume Z-Score"
                value={formatRatio(latestIndicator?.volume_zscore, 2)}
                hint="Volume terhadap 20 bar sebelumnya"
              />
              <IndicatorCard label="VWAP" value={formatRupiah(vwapValue)} hint={vwapHint} />
            </div>
          </section>

          <section className="rounded-lg border border-line bg-card">
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-fg">Fundamental</h2>
              <p className="mt-0.5 text-xs text-muted">
                Filter risiko tambahan, bukan penentu utama keputusan intraday.
              </p>
            </div>
            {detail.fundamentals ? (
              <div className="p-4">
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {fundamentalFields.map((field) => (
                    <div key={field.label} className="rounded-md border border-line bg-bg p-3">
                      <dt className="text-xs text-muted">{field.label}</dt>
                      <dd className="num mt-1 text-sm font-medium text-fg">{field.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-xs text-muted">
                  Sumber: {detail.fundamentals.source}. Per {formatWibDate(detail.fundamentals.as_of)}.
                </p>
              </div>
            ) : (
              <p className="px-4 py-5 text-sm leading-relaxed text-muted">
                Data fundamental belum tersedia untuk saham ini. Skor fundamental memakai nilai netral 50 dan ditandai
                belum lengkap.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-line bg-card">
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-fg">Riwayat Sinyal</h2>
              <p className="mt-0.5 text-xs text-muted">
                Sinyal beli dan jual baru aktif setelah backtest dan validasi model.
              </p>
            </div>
            {detail.signals.length === 0 ? (
              <p className="px-4 py-5 text-sm leading-relaxed text-muted">
                Belum ada sinyal untuk saham ini. Pada tahap ini halaman menampilkan analisis dan skor rule-based tanpa
                sinyal transaksi.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {detail.signals.map((signal) => (
                  <li key={signal.id} className="px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-fg">{signal.type === "buy" ? "Beli" : "Jual"}</span>
                      <span className="text-xs text-muted">{signal.status}</span>
                      <span className="num text-xs text-muted">{formatWibDateTime(signal.created_at)}</span>
                    </div>
                    <p className="num mt-1 text-fg">
                      Harga sinyal {formatRupiah(signal.signal_price)} · TP {formatRupiah(signal.take_profit)} · SL{" "}
                      {formatRupiah(signal.stop_loss)}
                    </p>
                    {signal.reasons.length > 0 ? (
                      <p className="mt-1 text-xs text-muted">{signal.reasons.join("; ")}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4">
          {detail.score ? (
            <ScoreBreakdown score={detail.score} weights={config?.weights} />
          ) : (
            <section className="rounded-lg border border-line bg-card p-4 text-sm text-muted">
              Skor saham belum tersedia. Jalankan perhitungan analisis terlebih dahulu.
            </section>
          )}

          <section className="rounded-lg border border-line bg-card p-4">
            <h2 className="text-sm font-semibold text-fg">Level Support & Resistance</h2>
            <p className="mt-1 text-xs text-muted">
              Level swing high/low dari 20 bar terakhir data harian. Bukan rekomendasi.
            </p>
            {dailyLevels ? (
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-muted">Resistance</p>
                  {dailyLevels.resistances.length === 0 ? (
                    <p className="mt-1 text-xs text-muted">Belum terdeteksi</p>
                  ) : (
                    <ul className="mt-1 flex flex-col gap-1">
                      {dailyLevels.resistances.map((level) => (
                        <li key={level} className="num text-fg">
                          {formatRupiah(level)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted">Support</p>
                  {dailyLevels.supports.length === 0 ? (
                    <p className="mt-1 text-xs text-muted">Belum terdeteksi</p>
                  ) : (
                    <ul className="mt-1 flex flex-col gap-1">
                      {dailyLevels.supports.map((level) => (
                        <li key={level} className="num text-fg">
                          {formatRupiah(level)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">Indikator harian belum tersedia.</p>
            )}
          </section>

          <p className="rounded-lg border border-line bg-card p-4 text-xs leading-relaxed text-muted">
            Informasi ini alat bantu keputusan, bukan jaminan keuntungan. Periksa kualitas data, biaya transaksi, dan
            risiko sebelum mengambil keputusan. Warna merah menandakan harga naik dan hijau menandakan harga turun.
          </p>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";

import { CandidateList } from "@/components/candidates/CandidateList";
import { LiveQuote } from "@/components/market/LiveQuote";
import { PriceChange } from "@/components/market/PriceChange";
import { StockTable } from "@/components/market/StockTable";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { buildBuyCandidates } from "@/lib/candidates";
import { formatNumber, formatRatio, formatWibDate } from "@/lib/format";
import { REGIME_LABEL } from "@/lib/market";
import { getLatestSnapshot, getScannerScores } from "@/lib/queries";

export const dynamic = "force-dynamic";

const HOME_CANDIDATE_LIMIT = 6;

export default function OverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  const [snapshot, rows] = await Promise.all([getLatestSnapshot(), getScannerScores()]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-4">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Saham yang Cocok Dibeli</h1>
        </header>
        <EmptyState
          title="Data pasar belum tersedia"
          description="Belum ada snapshot pasar di database. Jalankan proses ingestion data dan perhitungan analisis terlebih dahulu, lalu muat ulang halaman ini."
        />
      </div>
    );
  }

  const summary = snapshot.summary;
  const regimeDetail = summary.regime_detail;
  const regimeLabel = snapshot.regime ? (REGIME_LABEL[snapshot.regime] ?? snapshot.regime) : null;
  const maxSectorMove = Math.max(
    1,
    ...snapshot.sector_performance.map((sector) => Math.abs(sector.avg_change_pct)),
  );
  const result = buildBuyCandidates(rows);
  const topCandidates = result.candidates.slice(0, HOME_CANDIDATE_LIMIT);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">Saham yang Cocok Dibeli</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Kandidat hasil screening untuk dipantau di sesi berikutnya, berdasarkan data penutupan{" "}
              {formatWibDate(snapshot.as_of)}. Hasil penyaringan, bukan rekomendasi atau jaminan keuntungan.
            </p>
          </div>
          <DataFreshnessBadge meta={snapshot.meta} />
        </div>
      </header>

      {snapshot.regime === "bearish" ? (
        <div className="rounded-lg border border-warn/60 bg-warn/10 px-4 py-3 text-sm text-warn">
          Regime pasar sedang <strong>Bearish</strong> (IHSG di bawah EMA50 dan return 60 hari negatif). Risiko lebih
          tinggi: kecilkan ukuran posisi, wajib pasang stop loss, dan jangan lawan arus pasar.
        </div>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-fg">Kandidat teratas</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Dari <span className="num text-fg">{result.eligibleCount}</span> saham yang lolos filter likuiditas,{" "}
              <span className="num text-fg">{result.candidates.length}</span> saham memenuhi semua kriteria: skor
              minimal 65, harga di atas EMA20, RSI14 45-72, RVOL minimal 1,0x, dan momentum mendukung.
            </p>
          </div>
          {result.candidates.length > 0 ? (
            <Link
              href="/kandidat"
              className="rounded-md border border-line bg-card px-3 py-1.5 text-sm text-muted transition-colors hover:text-fg"
            >
              Lihat semua {result.candidates.length} kandidat →
            </Link>
          ) : null}
        </div>

        {topCandidates.length === 0 ? (
          <EmptyState
            title="Tidak ada saham yang cocok hari ini"
            description="Tidak ada saham yang memenuhi semua kriteria screening. Lebih baik menunggu daripada memaksa beli. Coba lagi setelah data pasar diperbarui."
          >
            <Link
              href="/scanner"
              className="inline-block rounded-md border border-line px-3 py-2 text-sm text-muted transition-colors hover:text-fg"
            >
              Lihat semua saham di scanner
            </Link>
          </EmptyState>
        ) : (
          <CandidateList candidates={topCandidates} />
        )}

        <p className="text-xs leading-relaxed text-muted">
          Catatan: backtest Mode A (pagi-sore) dan Mode B (sore-pagi) belum lolos gate validasi di{" "}
          <Link href="/backtest" className="text-accent hover:underline">
            halaman Backtest
          </Link>
          . Level entry/stop loss/target adalah referensi dari support, resistance, dan ATR data EOD, bukan instruksi
          beli. Hitung ukuran lot dan risiko di{" "}
          <Link href="/tanya-ai" className="text-accent hover:underline">
            Tanya AI
          </Link>
          .
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-fg">Kondisi Pasar</h2>
          <p className="mt-0.5 text-xs text-muted">
            Konteks sesi terakhir dan harga terbaru. Pergerakan harga di bawah bukan daftar beli.
          </p>
        </div>

        <div className="rounded-lg border border-line bg-card p-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs text-muted">IHSG</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <span className="num text-3xl font-semibold text-fg">
                  {snapshot.ihsg_value === null ? "-" : formatNumber(snapshot.ihsg_value, 2)}
                </span>
                <PriceChange value={snapshot.ihsg_change_pct} className="text-base" />
              </div>
            </div>
            <div className="max-w-md text-sm">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">Regime pasar</span>
                <span className="rounded border border-line bg-soft px-2 py-0.5 text-xs font-medium text-fg">
                  {regimeLabel ?? "Belum cukup data"}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Regime dihitung dari posisi IHSG terhadap EMA50 dan return 60 hari.
                {regimeDetail.ema50 !== null
                  ? ` EMA50: ${formatNumber(regimeDetail.ema50, 2)}.`
                  : ""}
                {regimeDetail.return_60d !== null
                  ? ` Return 60 hari: ${formatRatio(regimeDetail.return_60d * 100, 2)}%.`
                  : ""}
              </p>
            </div>
          </div>
          <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
            <span className="num text-fg">{summary.advancers}</span> dari{" "}
            <span className="num text-fg">{summary.total_stocks}</span> saham menguat,{" "}
            <span className="num text-fg">{summary.decliners}</span> melemah,{" "}
            <span className="num text-fg">{summary.unchanged}</span> tidak berubah pada sesi terakhir.
          </p>
        </div>

        <LiveQuote ticker="^JKSE" label="IHSG terbaru" />

        <div className="grid gap-4 lg:grid-cols-2">
          <StockTable title="Top Gainers" items={snapshot.top_gainers} metric="change" />
          <StockTable title="Top Losers" items={snapshot.top_losers} metric="change" />
          <StockTable title="Top Volume" items={snapshot.top_volume} metric="volume" />
          <StockTable title="Top Nilai Transaksi" items={snapshot.top_value} metric="value" />
        </div>

        <div className="rounded-lg border border-line bg-card">
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-fg">Performa Sektor</h2>
            <p className="mt-0.5 text-xs text-muted">
              Rata-rata perubahan harga saham universe pada sesi terakhir per sektor.
            </p>
          </div>
          {snapshot.sector_performance.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted">Belum ada data sektor.</p>
          ) : (
            <div className="table-scroll">
              <table className="w-full min-w-[420px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th scope="col" className="px-4 py-2 font-medium">
                      Sektor
                    </th>
                    <th scope="col" className="px-4 py-2 font-medium">
                      Rata-rata perubahan
                    </th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">
                      Jumlah saham
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.sector_performance.map((sector) => {
                    const width = Math.max(4, (Math.abs(sector.avg_change_pct) / maxSectorMove) * 100);
                    const positive = sector.avg_change_pct >= 0;
                    return (
                      <tr key={sector.sector} className="border-t border-line">
                        <td className="px-4 py-2 text-fg">{sector.sector}</td>
                        <td className="px-4 py-2">
                          <PriceChange value={sector.avg_change_pct} />
                          <div
                            className="mt-1 h-1.5 w-full max-w-[220px] overflow-hidden rounded-sm bg-soft"
                            aria-hidden="true"
                          >
                            <div
                              className={`h-full rounded-sm ${positive ? "bg-up" : "bg-down"}`}
                              style={{ width: `${width}%` }}
                            />
                          </div>
                        </td>
                        <td className="num px-4 py-2 text-right text-muted">{sector.count}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="text-xs leading-relaxed text-muted">
          Daftar pergerakan dihitung dari saham universe yang datanya tersedia pada tanggal snapshot. Saham tanpa data
          pada tanggal tersebut tidak dimasukkan ke peringkat.
        </p>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CandidateList } from "@/components/candidates/CandidateList";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { buildBuyCandidates, CANDIDATE_CRITERIA } from "@/lib/candidates";
import { formatWibDate } from "@/lib/format";
import { REGIME_LABEL } from "@/lib/market";
import { getLatestSnapshot, getScannerScores } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kandidat Beli | CekSaham",
};

export default function CandidatesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CandidatesContent />
    </Suspense>
  );
}

async function CandidatesContent() {
  const [rows, snapshot] = await Promise.all([getScannerScores(), getLatestSnapshot()]);
  const result = buildBuyCandidates(rows);
  const meta = snapshot?.meta ?? rows[0]?.meta ?? null;
  const regimeLabel = snapshot?.regime ? (REGIME_LABEL[snapshot.regime] ?? snapshot.regime) : null;
  const asOfText = snapshot?.as_of ?? rows[0]?.as_of ?? "";

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">Kandidat Beli</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Daftar saham yang lolos kriteria screening untuk dipantau di sesi berikutnya, lengkap dengan alasan dan
              level referensi. Ini hasil penyaringan, bukan rekomendasi atau jaminan keuntungan.
            </p>
          </div>
          {meta ? <DataFreshnessBadge meta={meta} /> : null}
        </div>
      </header>

      {snapshot?.regime === "bearish" ? (
        <div className="rounded-lg border border-warn/60 bg-warn/10 px-4 py-3 text-sm text-warn">
          Regime pasar sedang <strong>Bearish</strong> (IHSG di bawah EMA50 dan return 60 hari negatif). Risiko lebih
          tinggi: kecilkan ukuran posisi, wajib pasang stop loss, dan jangan lawan arus pasar.
        </div>
      ) : null}

      <section className="rounded-lg border border-line bg-card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-fg">
            {result.candidates.length} saham cocok dari {result.eligibleCount} saham eligible
          </h2>
          <p className="text-xs text-muted">
            {asOfText ? `Data penutupan sesi ${formatWibDate(asOfText)} (EOD)` : "Data penutupan terakhir (EOD)"}
            {regimeLabel ? ` · Regime ${regimeLabel}` : ""}
          </p>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Kriteria yang dipakai (semua harus terpenuhi):
        </p>
        <ul className="mt-1.5 grid gap-1 text-xs leading-relaxed text-muted sm:grid-cols-2">
          {CANDIDATE_CRITERIA.map((criterion) => (
            <li key={criterion} className="flex gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
              <span>{criterion}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-warn">
          Catatan penting: backtest Mode A (pagi-sore) dan Mode B (sore-pagi) belum lolos gate validasi. Daftar ini
          alat bantu screening berbasis data penutupan, bukan sinyal terverifikasi. Harga terbaru (delayed ±15 menit)
          ada di panel IHSG dan halaman detail saham.
        </p>
      </section>

      {result.candidates.length === 0 ? (
        <EmptyState
          title="Tidak ada saham yang cocok hari ini"
          description="Tidak ada saham yang memenuhi semua kriteria. Itu informasi yang berguna: lebih baik menunggu daripada memaksa beli. Coba lagi setelah data pasar diperbarui."
        >
          <Link
            href="/scanner"
            className="inline-block rounded-md border border-line px-3 py-2 text-sm text-muted transition-colors hover:text-fg"
          >
            Lihat semua saham di scanner
          </Link>
        </EmptyState>
      ) : (
        <CandidateList candidates={result.candidates} />
      )}

      <section className="rounded-lg border border-line bg-card p-4">
        <h2 className="text-sm font-semibold text-fg">Cara pakai daftar ini</h2>
        <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-relaxed text-muted">
          <li>Baca alasan dan peringatan tiap saham. Pastikan kamu paham kenapa saham itu masuk daftar.</li>
          <li>
            Besok pagi, cek harga terbaru dan IHSG. Untuk Mode A (beli pagi, jual sore), tunggu konfirmasi bar 10:15:
            harga di atas VWAP dan RVOL tetap tinggi.
          </li>
          <li>
            Hitung jumlah lot dan risiko dengan modal kamu di{" "}
            <Link href="/tanya-ai" className="text-accent hover:underline">
              Tanya AI
            </Link>
            . Risiko maksimal 1-2% modal per posisi. Biaya transaksi sekitar 0,9-1% per trade, jadi harga harus naik
            lebih dari itu untuk untung bersih.
          </li>
        </ol>
      </section>
    </div>
  );
}

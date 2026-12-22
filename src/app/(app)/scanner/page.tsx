import Link from "next/link";
import { Suspense } from "react";

import { AiAssistant } from "@/components/ai/AiAssistant";
import { ScannerFilters } from "@/components/scanner/ScannerFilters";
import { ScannerTable } from "@/components/scanner/ScannerTable";
import { DataFreshnessBadge } from "@/components/ui/DataFreshnessBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { CATEGORY_LABEL } from "@/lib/market";
import { filterScores, getActiveScoringConfig, getLatestSnapshot, getScannerScores } from "@/lib/queries";
import type { ScoreCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function buildQuery(base: Record<string, string>, overrides: Record<string, string>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...base, ...overrides })) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export default function ScannerPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ScannerContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ScannerContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const rawView = first(params.view);
  const view = rawView === "excluded" || rawView === "all" ? rawView : "eligible";
  const rawCategory = first(params.category);
  const category = rawCategory in CATEGORY_LABEL ? (rawCategory as ScoreCategory) : "";
  const sector = first(params.sector);
  const q = first(params.q).slice(0, 60);

  const [allScores, snapshot, config] = await Promise.all([
    getScannerScores(),
    getLatestSnapshot(),
    getActiveScoringConfig(),
  ]);

  const eligibleCount = allScores.filter((row) => row.eligible).length;
  const excludedCount = allScores.length - eligibleCount;
  const sectors = Array.from(new Set(allScores.map((row) => row.sector))).sort();
  const filtered = filterScores(allScores, {
    view,
    sector: sector || undefined,
    category: category || undefined,
    q: q || undefined,
  });

  const meta = snapshot?.meta ?? allScores[0]?.meta ?? null;
  const preserved = { sector, category, q };

  const weightsText = config
    ? `Teknikal ${Math.round((config.weights.technical ?? 0) * 100)}%, Volume & Likuiditas ${Math.round(
        (config.weights.volume_liquidity ?? 0) * 100,
      )}%, Fundamental ${Math.round((config.weights.fundamental ?? 0) * 100)}%, ML ${Math.round(
        (config.weights.ml ?? 0) * 100,
      )}%`
    : null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">Scanner Pra-Pasar</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Ranking saham likuid BEI berdasarkan data penutupan terakhir. Skor tinggi adalah hasil penyaringan,
              bukan rekomendasi beli.
            </p>
          </div>
          {meta ? <DataFreshnessBadge meta={meta} /> : null}
        </div>
      </header>

      <Link
        href="/kandidat"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/60 bg-accent-soft px-4 py-3 text-sm text-fg transition-opacity hover:opacity-90"
      >
        <span>
          Ingin langsung lihat saham yang cocok dibeli? Buka daftar <strong>Kandidat Beli</strong> yang sudah disaring
          beserta alasan dan level referensinya.
        </span>
        <span className="font-medium text-accent">Kandidat Beli →</span>
      </Link>

      <AiAssistant
        context={{ page: "scanner" }}
        title="Tanya AI tentang scanner"
        suggestions={[
          "Tampilkan 10 saham skor tertinggi yang lolos filter",
          "Saham sektor Keuangan yang masuk kategori Positive",
          "Kenapa banyak saham dikecualikan dari scanner?",
        ]}
      />

      {allScores.length === 0 ? (
        <EmptyState
          title="Belum ada skor saham"
          description="Skor belum dihitung untuk universe ini. Jalankan proses ingestion data lalu perhitungan analisis, kemudian muat ulang halaman."
        />
      ) : (
        <>
          <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted">
            <p>
              MLScore belum aktif karena model prediksi belum lolos gate validasi. Skor memakai konfigurasi{" "}
              <span className="num text-fg">{config?.version ?? "tidak diketahui"}</span>
              {weightsText ? ` dengan bobot ${weightsText}.` : "."}
            </p>
            <p>
              Skor fundamental memakai nilai netral 50 selama data fundamental belum tersedia. Filter likuiditas,
              status suspend, dan indikasi ARA menahan saham dari daftar sinyal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-line">
            <Link
              href={`/scanner${buildQuery(preserved, { view: "eligible" })}`}
              aria-current={view === "eligible" ? "page" : undefined}
              className={`border-b-2 px-3 py-2 text-sm transition-colors ${
                view === "eligible"
                  ? "border-accent font-medium text-fg"
                  : "border-transparent text-muted hover:text-fg"
              }`}
            >
              Lolos filter ({eligibleCount})
            </Link>
            <Link
              href={`/scanner${buildQuery(preserved, { view: "excluded" })}`}
              aria-current={view === "excluded" ? "page" : undefined}
              className={`border-b-2 px-3 py-2 text-sm transition-colors ${
                view === "excluded"
                  ? "border-accent font-medium text-fg"
                  : "border-transparent text-muted hover:text-fg"
              }`}
            >
              Dikecualikan ({excludedCount})
            </Link>
          </div>

          <ScannerFilters
            sectors={sectors}
            view={view}
            sector={sector}
            category={category}
            q={q}
          />

          {filtered.length === 0 ? (
            <EmptyState
              title="Tidak ada saham yang cocok"
              description="Belum ada saham yang lolos filter saat ini. Longgarkan filter, pilih tab lain, atau reset filter."
            >
              <Link
                href="/scanner"
                className="inline-block rounded-md border border-line px-3 py-2 text-sm text-muted transition-colors hover:text-fg"
              >
                Reset filter
              </Link>
            </EmptyState>
          ) : (
            <>
              <p className="text-xs text-muted">
                Menampilkan <span className="num text-fg">{filtered.length}</span> saham, diurutkan dari skor
                tertinggi. Nilai 20h adalah rata-rata nilai transaksi harian 20 bar terakhir.
              </p>
              <ScannerTable rows={filtered} showExcluded={view === "excluded"} />
            </>
          )}
        </>
      )}
    </div>
  );
}

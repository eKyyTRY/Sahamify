import Link from "next/link";

import { CATEGORY_LABEL } from "@/lib/market";
import type { ScoreCategory } from "@/lib/types";

export function ScannerFilters({
  sectors,
  view,
  sector,
  category,
  q,
}: {
  sectors: string[];
  view: string;
  sector: string;
  category: string;
  q: string;
}) {
  const categories = Object.entries(CATEGORY_LABEL) as [ScoreCategory, string][];
  return (
    <form method="get" action="/scanner" className="rounded-lg border border-line bg-card p-4">
      <input type="hidden" name="view" value={view} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filter-q" className="text-xs text-muted">
            Cari kode atau nama
          </label>
          <input
            id="filter-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Contoh: BBCA"
            className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-fg placeholder:text-faint"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filter-sector" className="text-xs text-muted">
            Sektor
          </label>
          <select
            id="filter-sector"
            name="sector"
            defaultValue={sector}
            className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-fg"
          >
            <option value="">Semua sektor</option>
            {sectors.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filter-category" className="text-xs text-muted">
            Kategori skor
          </label>
          <select
            id="filter-category"
            name="category"
            defaultValue={category}
            className="rounded-md border border-line bg-bg px-3 py-2 text-sm text-fg"
          >
            <option value="">Semua kategori</option>
            {categories.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90"
          >
            Terapkan filter
          </button>
          <Link
            href={view === "excluded" ? "/scanner?view=excluded" : "/scanner"}
            className="rounded-md border border-line px-3 py-2 text-sm text-muted transition-colors hover:text-fg"
          >
            Reset
          </Link>
        </div>
      </div>
    </form>
  );
}

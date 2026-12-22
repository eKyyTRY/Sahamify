import Link from "next/link";

import { CategoryBadge } from "@/components/ui/CategoryBadge";
import { PriceChange } from "@/components/market/PriceChange";
import {
  formatCompactRupiah,
  formatRatio,
  formatRupiah,
  formatScore,
} from "@/lib/format";
import { FLAG_LABEL } from "@/lib/market";
import type { ScoredStock } from "@/lib/types";

function noteFor(row: ScoredStock, showExcluded: boolean): string {
  if (showExcluded || !row.eligible) {
    return row.excluded_reasons.length > 0 ? row.excluded_reasons.join("; ") : "-";
  }
  const flags = (row.breakdown.flags ?? []).filter(
    (flag) => flag !== "fundamental_incomplete" && flag !== "ml_disabled",
  );
  if (flags.length === 0) return "-";
  return flags.map((flag) => FLAG_LABEL[flag] ?? flag).join(", ");
}

export function ScannerTable({
  rows,
  showExcluded = false,
}: {
  rows: ScoredStock[];
  showExcluded?: boolean;
}) {
  return (
    <div className="rounded-lg border border-line bg-card">
      <div className="table-scroll">
        <table className="w-full min-w-[980px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="px-3 py-2.5 font-medium">
                #
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium">
                Kode / Nama
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium">
                Sektor
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Harga
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Perubahan
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Skor
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium">
                Kategori
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                RVOL
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Nilai 20h
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium">
                Catatan
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const metrics = row.breakdown.metrics;
              const note = noteFor(row, showExcluded);
              return (
                <tr key={row.ticker} className="border-b border-line last:border-b-0 hover:bg-soft/60">
                  <td className="num px-3 py-2.5 text-muted">{index + 1}</td>
                  <td className="px-3 py-2.5">
                    <Link
                      href={`/stocks/${row.code}`}
                      className="num font-medium text-fg hover:text-accent hover:underline"
                    >
                      {row.code}
                    </Link>
                    <p className="max-w-[220px] truncate text-xs text-muted">{row.name}</p>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted">{row.sector}</td>
                  <td className="num px-3 py-2.5 text-right text-fg">
                    {formatRupiah(metrics.close)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <PriceChange value={metrics.change_pct} />
                  </td>
                  <td className="num px-3 py-2.5 text-right font-semibold text-fg">
                    {formatScore(row.score)}
                  </td>
                  <td className="px-3 py-2.5">
                    <CategoryBadge category={row.category} />
                  </td>
                  <td className="num px-3 py-2.5 text-right text-fg">
                    {metrics.rvol === null ? "-" : `${formatRatio(metrics.rvol, 2)}x`}
                  </td>
                  <td className="num px-3 py-2.5 text-right text-fg">
                    {formatCompactRupiah(metrics.avg_value_20d)}
                  </td>
                  <td
                    className={`max-w-[240px] px-3 py-2.5 text-xs leading-relaxed ${
                      !row.eligible ? "text-warn" : "text-muted"
                    }`}
                  >
                    {note}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

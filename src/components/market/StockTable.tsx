import Link from "next/link";

import { PriceChange } from "@/components/market/PriceChange";
import { formatCompactRupiah, formatRupiah, formatVolume } from "@/lib/format";
import type { SnapshotItem } from "@/lib/types";

export function StockTable({
  title,
  items,
  metric,
  emptyText = "Belum ada data untuk daftar ini.",
}: {
  title: string;
  items: SnapshotItem[];
  metric: "change" | "volume" | "value";
  emptyText?: string;
}) {
  return (
    <section className="rounded-lg border border-line bg-card">
      <div className="border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-5 text-sm text-muted">{emptyText}</p>
      ) : (
        <div className="table-scroll">
          <table className="w-full min-w-[300px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th scope="col" className="px-4 py-2 font-medium">
                  Kode
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Harga
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  {metric === "volume" ? "Volume" : metric === "value" ? "Nilai" : "Perubahan"}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.ticker} className="border-t border-line">
                  <td className="px-4 py-2">
                    <Link
                      href={`/stocks/${item.code}`}
                      className="num font-medium text-fg hover:text-accent hover:underline"
                    >
                      {item.code}
                    </Link>
                    <p className="max-w-[180px] truncate text-xs text-muted">{item.name}</p>
                  </td>
                  <td className="num px-4 py-2 text-right text-fg">{formatRupiah(item.close)}</td>
                  <td className="px-4 py-2 text-right">
                    {metric === "change" ? (
                      <PriceChange value={item.change_pct} />
                    ) : (
                      <span className="num text-fg">
                        {metric === "volume" ? formatVolume(item.volume) : formatCompactRupiah(item.value)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

import type { MarketMeta } from "@/lib/types";
import { DATA_QUALITY_LABEL } from "@/lib/market";
import { formatWibDateTime } from "@/lib/format";

export function DataFreshnessBadge({ meta }: { meta: MarketMeta }) {
  const label = DATA_QUALITY_LABEL[meta.data_quality];
  const time = meta.as_of ? formatWibDateTime(meta.as_of) : "waktu tidak tersedia";
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded border px-2 py-1 text-xs ${
        meta.is_stale
          ? "border-warn/60 bg-warn/10 text-warn"
          : "border-line bg-card text-muted"
      }`}
      aria-label={`Kualitas data: ${label}. Waktu data: ${time}. Sumber: ${meta.source}.${
        meta.is_stale ? " Data basi." : ""
      }`}
    >
      <span className="font-medium">{meta.is_stale ? "Data basi" : label}</span>
      <span className="num">{time}</span>
      <span className="text-faint">Sumber: {meta.source}</span>
    </span>
  );
}

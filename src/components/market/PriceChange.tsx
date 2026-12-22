import { formatPercent } from "@/lib/format";

export function PriceChange({
  value,
  className = "",
}: {
  value: number | null | undefined;
  className?: string;
}) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className={`num text-muted ${className}`}>-</span>;
  }
  const tone = value > 0 ? "text-up" : value < 0 ? "text-down" : "text-muted";
  const arrow = value > 0 ? "▲" : value < 0 ? "▼" : "■";
  return (
    <span className={`num inline-flex items-center gap-1 ${tone} ${className}`}>
      <span aria-hidden="true" className="text-xs">
        {arrow}
      </span>
      <span>{formatPercent(value)}</span>
    </span>
  );
}

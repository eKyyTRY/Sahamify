import { CATEGORY_LABEL } from "@/lib/market";
import type { ScoreCategory } from "@/lib/types";

const styles: Record<ScoreCategory, string> = {
  strong_potential: "border-accent/60 bg-accent-soft text-accent",
  positive: "border-line bg-soft text-fg",
  neutral: "border-line bg-card text-muted",
  weak: "border-line bg-card text-muted",
  high_risk: "border-warn/60 bg-warn/10 text-warn",
};

export function CategoryBadge({ category }: { category: ScoreCategory }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded border px-2 py-0.5 text-xs font-medium ${styles[category]}`}
    >
      {CATEGORY_LABEL[category]}
    </span>
  );
}

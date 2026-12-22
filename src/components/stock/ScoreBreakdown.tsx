import { CategoryBadge } from "@/components/ui/CategoryBadge";
import { formatScore } from "@/lib/format";
import { FLAG_LABEL } from "@/lib/market";
import type { ScoredStock } from "@/lib/types";

function Bar({ label, value, weight }: { label: string; value: number; weight?: number }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-fg">{label}</span>
        <span className="num text-muted">
          {formatScore(value)}
          {weight !== undefined ? (
            <span className="text-faint"> (bobot {Math.round(weight * 100)}%)</span>
          ) : null}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-soft" aria-hidden="true">
        <div className="h-full rounded-sm bg-accent" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export function ScoreBreakdown({
  score,
  weights,
}: {
  score: ScoredStock;
  weights?: Record<string, number>;
}) {
  const flags = score.breakdown.flags ?? [];
  const ml = score.breakdown.ml;
  const fundamental = score.breakdown.fundamental;

  return (
    <section className="rounded-lg border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-fg">Skor Saham</h2>
          <p className="mt-1 text-xs text-muted">Konfigurasi {score.scoring_config_version}</p>
        </div>
        <CategoryBadge category={score.category} />
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span className="num text-4xl font-semibold text-fg">{formatScore(score.score)}</span>
        <span className="text-sm text-muted">/ 100</span>
      </div>

      <div className="mt-5 flex flex-col gap-4">
        <Bar label="Teknikal" value={score.technical_score} weight={weights?.technical} />
        <Bar
          label="Volume & Likuiditas"
          value={score.volume_liquidity_score}
          weight={weights?.volume_liquidity}
        />
        <Bar label="Fundamental" value={score.fundamental_score} weight={weights?.fundamental} />
        <Bar label="Prediksi ML" value={score.ml_score} weight={weights?.ml} />
      </div>

      <div className="mt-5 flex flex-col gap-2 text-xs leading-relaxed text-muted">
        {fundamental.incomplete ? (
          <p>Data fundamental belum lengkap untuk saham ini. Skor fundamental memakai nilai netral 50.</p>
        ) : null}
        {!ml.enabled ? (
          <p>{ml.reason || "MLScore belum aktif."} Bobot ML dialihkan ke komponen lain.</p>
        ) : null}
        {flags.filter((flag) => flag !== "fundamental_incomplete" && flag !== "ml_disabled").length > 0 ? (
          <p>
            Catatan:{" "}
            {flags
              .filter((flag) => flag !== "fundamental_incomplete" && flag !== "ml_disabled")
              .map((flag) => FLAG_LABEL[flag] ?? flag)
              .join(", ")}
            .
          </p>
        ) : null}
      </div>

      {!score.eligible && score.excluded_reasons.length > 0 ? (
        <div className="mt-4 rounded-md border border-warn/50 bg-warn/10 p-3 text-xs text-warn">
          <p className="font-medium">Tidak lolos filter sinyal</p>
          <ul className="mt-1 list-disc pl-4">
            {score.excluded_reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

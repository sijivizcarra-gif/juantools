"use client";

import type { NupProgress } from "@/lib/nupEngine";

type NupProgressBarProps = {
  progress: NupProgress;
  /** Background of the bar track; use the colour that contrasts with the surface it sits on. */
  trackClassName?: string;
};

/**
 * Real progress for Print Saver. The bar fills only while pages are being measured/rendered
 * (work that can actually be counted). Other stages show their name with the animated stripes
 * and no percentage, because they can't report one honestly.
 */
export default function NupProgressBar({
  progress,
  trackClassName = "bg-white",
}: NupProgressBarProps) {
  const measurable = progress.overall !== null;
  const pct = measurable ? Math.round((progress.overall as number) * 100) : null;

  return (
    <div className="space-y-2" role="status" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-extrabold text-charcoal">{progress.label}</p>
        {pct !== null && (
          <span className="text-xs font-bold text-muted tabular-nums">{pct}%</span>
        )}
      </div>
      <div
        className={`h-2.5 rounded-pill overflow-hidden ${trackClassName}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
      >
        <div
          className="h-full rounded-pill bg-sky-strong progress-stripes transition-[width] duration-300"
          style={{ width: measurable ? `${Math.max(3, pct as number)}%` : "100%" }}
        />
      </div>
      {progress.detail && (
        <p className="text-xs font-bold text-muted">{progress.detail}</p>
      )}
    </div>
  );
}

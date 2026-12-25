import type { HTMLAttributes, ReactNode } from "react";

export type BadgeTone = "neutral" | "idle" | "sky" | "success" | "warning" | "danger" | "solid";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-white border-charcoal/20 text-charcoal",
  idle: "bg-white/70 border-line text-charcoal/50",
  sky: "bg-sky/60 border-transparent text-charcoal",
  success: "bg-success-soft border-success-line text-success-strong",
  warning: "bg-warning-soft border-warning-line text-warning-strong",
  danger: "bg-danger-soft border-danger-line text-danger-strong",
  solid: "bg-charcoal border-charcoal text-cream",
};

export default function Badge({
  tone = "neutral",
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone; children?: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill border px-3 py-1 text-xs font-bold ${TONES[tone]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </span>
  );
}

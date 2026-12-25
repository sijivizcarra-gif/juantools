"use client";

import { useEffect, useState, type ReactNode } from "react";
import Dockie from "@/components/mascot/Dockie";
import { MASCOT_NAME } from "@/lib/brand";
import Button from "@/components/ui/Button";

/** Turns true only after `on` has stayed true for `delayMs`, so very fast jobs do not flash this screen. */
export function useDelayedFlag(on: boolean, delayMs: number) {
  const [flag, setFlag] = useState(false);
  useEffect(() => {
    if (!on) {
      setFlag(false);
      return;
    }
    const t = setTimeout(() => setFlag(true), delayMs);
    return () => clearTimeout(t);
  }, [on, delayMs]);
  return flag;
}

/** Shown in place of the options while a tool is working: Dockie at work, plus progress and Stop when they exist. */
export default function ApplyingView({
  title,
  icon,
  statusText,
  onStop,
  children,
}: {
  title: string;
  icon: ReactNode;
  statusText?: string;
  onStop?: () => void;
  children?: ReactNode;
}) {
  const detail =
    statusText && statusText.trim() && statusText !== "Working…"
      ? statusText
      : `${MASCOT_NAME} is working on your file…`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center text-center gap-3 py-4 motion-reduce:[&_*]:animate-none"
    >
      <Dockie mood="idle" face="focused" pose="rest" size={150} />
      <h3 className="font-extrabold text-xl">Applying…</h3>
      <p className="flex items-center gap-2 text-sm font-bold text-muted">
        {icon} {title}
      </p>
      <p className="text-xs font-bold text-muted">{detail}</p>
      <div className="flex gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-2.5 h-2.5 rounded-pill bg-charcoal"
            style={{ animation: "mascot-dot 1.2s ease-in-out infinite", animationDelay: `${i * 0.2}s` }}
          />
        ))}
      </div>
      {children && <div className="w-full">{children}</div>}
      {onStop ? (
        <Button variant="ghost" fullWidth onClick={onStop}>
          Stop
        </Button>
      ) : (
        <p className="text-xs text-charcoal/50">Keep this page open while it works.</p>
      )}
    </div>
  );
}

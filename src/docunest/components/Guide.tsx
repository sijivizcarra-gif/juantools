"use client";

import { CircleCheck, Lightbulb, TriangleAlert, Wrench, X, type LucideIcon } from "lucide-react";
import Mascot, { Mood } from "./Mascot";

export type Tone = "info" | "success" | "warning" | "error";

const TONES: Record<Tone, { bg: string; border: string; title: string; icon: LucideIcon }> = {
  info: { bg: "bg-white", border: "border-line", title: "text-charcoal", icon: Lightbulb },
  success: { bg: "bg-success-soft", border: "border-success-line", title: "text-success-strong", icon: CircleCheck },
  warning: { bg: "bg-warning-soft", border: "border-warning-line", title: "text-warning-strong", icon: TriangleAlert },
  error: { bg: "bg-danger-soft", border: "border-danger-line", title: "text-danger-strong", icon: Wrench },
};

export function SpeechBubble({
  tone = "info",
  title,
  children,
  tip,
  detail,
}: {
  tone?: Tone;
  title?: string;
  children: React.ReactNode;
  tip?: string;
  detail?: string;
}) {
  const t = TONES[tone];
  return (
    <div className={`bubble-pop relative flex-1 min-w-0 rounded-lg border-2 ${t.border} ${t.bg} px-5 py-4 shadow-sm`}>
      {/* tail: points up on phones, points left (toward Dockie) on wider screens */}
      <span
        aria-hidden
        className={`absolute -top-[9px] left-12 h-4 w-4 rotate-45 ${t.bg} ${t.border} border-t-2 border-l-2 sm:-left-[9px] sm:top-9 sm:border-t-0 sm:border-b-2`}
      />
      {title && (
        <p className={`font-extrabold text-base mb-1 ${t.title}`}>
          <t.icon size={18} aria-hidden className="inline mr-1.5 align-[-3px]" />
          {title}
        </p>
      )}
      <div className="text-sm leading-relaxed text-charcoal/90">{children}</div>
      {tip && (
        <p className="mt-2.5 text-sm rounded-md bg-sky/40 px-3 py-2 text-charcoal">
          <span className="font-extrabold">Try this: </span>
          {tip}
        </p>
      )}
      {detail && (
        <details className="mt-2 text-xs text-muted">
          <summary className="cursor-pointer select-none font-bold min-h-11 content-center">Technical details</summary>
          <p className="mt-1 break-words font-mono">{detail}</p>
        </details>
      )}
    </div>
  );
}

export default function Guide({
  mood,
  tone,
  title,
  text,
  tip,
  detail,
  onHide,
  messageKey,
}: {
  mood: Mood;
  tone: Tone;
  title?: string;
  text: React.ReactNode;
  tip?: string;
  detail?: string;
  onHide: () => void;
  /** changes whenever the message changes, so the bubble re-plays its pop animation */
  messageKey: string;
}) {
  return (
    <div className="relative flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5">
      <Mascot mood={mood} size={104} className="sm:mt-1" />
      <div key={messageKey} className="flex w-full min-w-0 flex-1">
        <SpeechBubble tone={tone} title={title} tip={tip} detail={detail}>
          {text}
        </SpeechBubble>
      </div>
      <button type="button"
        onClick={onHide}
        className="absolute -top-2 right-0 text-xs font-bold text-muted hover:text-charcoal px-3 min-h-11 rounded-pill hover:bg-white/70 transition"
        aria-label="Hide the guide"
      >
        Hide guide <X size={18} aria-hidden className="inline" />
      </button>
    </div>
  );
}

/** Small floating Dockie that brings the guide back after it was hidden. */
export function GuideToggle({ onShow }: { onShow: () => void }) {
  return (
    <button type="button"
      onClick={onShow}
      className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] right-[calc(1.25rem+env(safe-area-inset-right,0px))] z-20 flex items-center gap-2 rounded-pill bg-white pl-2 pr-4 py-2 shadow-sm border-2 border-line hover:scale-105 transition font-extrabold text-sm"
      aria-label="Show the guide"
    >
      <Mascot size={36} />
      Need help?
    </button>
  );
}

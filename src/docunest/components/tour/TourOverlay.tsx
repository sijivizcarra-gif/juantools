"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Dockie from "@/components/mascot/Dockie";
import type { TourStep } from "@/components/tour/steps";
import { ChevronLeft, Lightbulb } from "@/components/tour/icons";

type TourOverlayProps = {
  open: boolean;
  steps: TourStep[];
  currentStep: number;
  onStepChange: (i: number) => void;
  onClose: () => void;
  onRequestTab?: (tab: "checker" | "converter" | "pdf") => void;
};

type Rect = { top: number; left: number; width: number; height: number; radius: number };
type Insets = { top: number; right: number; bottom: number; left: number };
type View = { w: number; h: number; insets: Insets };
type MascotSize = "full" | "mid";
type Layout = {
  side: "top" | "bottom";
  mascot: MascotSize;
  /** Set only when the card cannot fit whole: it then scrolls inside this height. */
  maxH: number | null;
  /** true when the whole card fits beside the target without touching it. */
  fits: boolean;
};

/** Dockie stands next to the card and talks to the person; `size` is his box in px. */
const MASCOT: Record<MascotSize, { size: number }> = {
  full: { size: 104 },
  mid: { size: 76 },
};
const EDGE = 12; // space between the card and the screen edge
const GAP = 14; // space between the card and the highlighted target
const MIN_CARD_H = 150;

function computeLayout(rect: Rect | null, cardH: number, view: View): Layout {
  const topLimit = view.insets.top + EDGE;
  const bottomLimit = view.h - view.insets.bottom - EDGE;
  const avail = rect
    ? {
        top: Math.max(0, rect.top - GAP - topLimit),
        bottom: Math.max(0, bottomLimit - (rect.top + rect.height + GAP)),
      }
    : { top: 0, bottom: Math.max(0, bottomLimit - topLimit) };

  // Dockie's size only depends on the screen width, so the card width (and height) stays stable.
  const mascot: MascotSize = view.w >= 440 ? "full" : "mid";

  const mid = rect ? rect.top + rect.height / 2 : 0;
  const pref: "top" | "bottom" = rect && mid > view.h * 0.5 ? "top" : "bottom";
  const other: "top" | "bottom" = pref === "top" ? "bottom" : "top";

  for (const side of [pref, other]) {
    if (!rect && side === "top") continue;
    if (cardH <= avail[side]) return { side, mascot, maxH: null, fits: true };
  }
  // Nothing fits whole: use the roomier side and let the card scroll inside.
  const side: "top" | "bottom" = rect && avail.top > avail.bottom ? "top" : "bottom";
  return { side, mascot, maxH: Math.max(avail[side], MIN_CARD_H), fits: false };
}

/** How long we wait for a step's target to appear before skipping that step. */
const FIND_TIMEOUT_MS = 3000;

export default function TourOverlay({
  open,
  steps,
  currentStep,
  onStepChange,
  onClose,
  onRequestTab,
}: TourOverlayProps) {
  const [rect, setRect] = useState<Rect | null>(null);
  const [mounted, setMounted] = useState(false);
  const [cardH, setCardH] = useState(320);
  const [view, setView] = useState<View>({
    w: 360,
    h: 640,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  const uid = useId();
  const titleId = `${uid}-title`;
  const bodyId = `${uid}-body`;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const cardHRef = useRef(320);
  const adjustedRef = useRef(false);

  const rafRef = useRef<number | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  // Keep the latest callbacks / numbers in refs so effects don't restart on every render.
  const cbRef = useRef({ onStepChange, onClose, onRequestTab });
  const navRef = useRef({ currentStep, total: steps.length });
  useEffect(() => {
    cbRef.current = { onStepChange, onClose, onRequestTab };
    navRef.current = { currentStep, total: steps.length };
  });

  const step: TourStep | undefined = steps[currentStep];
  const target = step?.target;
  const tabKey = step?.tab;

  useEffect(() => {
    setMounted(true);
  }, []);

  const readView = useCallback((): View => {
    const root = rootRef.current;
    const probe = probeRef.current;
    const cs = probe ? window.getComputedStyle(probe) : null;
    const num = (v: string | undefined) => parseFloat(v || "0") || 0;
    return {
      w: root?.clientWidth || window.innerWidth,
      h: root?.clientHeight || window.innerHeight,
      insets: {
        top: num(cs?.paddingTop),
        right: num(cs?.paddingRight),
        bottom: num(cs?.paddingBottom),
        left: num(cs?.paddingLeft),
      },
    };
  }, []);

  const measure = useCallback(() => {
    if (!target) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 8;
    const w = r.width + pad * 2;
    const h = r.height + pad * 2;
    const br = parseFloat(window.getComputedStyle(el).borderTopLeftRadius) || 0;
    const next: Rect = {
      top: r.top - pad,
      left: r.left - pad,
      width: w,
      height: h,
      // match the target's own corners (plus the padding), never more than a pill
      radius: Math.max(12, Math.min(br + pad, h / 2, w / 2)),
    };
    const v = readView();
    setRect(next);
    setView(v);
  }, [target, readView]);

  /**
   * Runs once per step, after the first smooth scroll has finished. If the card cannot
   * sit beside the target, it nudges the page so there is room. The spotlight follows via the scroll listener.
   */
  const makeRoom = useCallback(() => {
    if (!target) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pad = 8;
    const next = { top: r.top - pad, left: r.left - pad, width: r.width + pad * 2, height: r.height + pad * 2, radius: 12 };
    const v = readView();
    if (!adjustedRef.current && cardHRef.current) {
      const lay = computeLayout(next, cardHRef.current, v);
      if (!lay.fits) {
        adjustedRef.current = true;
        const topLimit = v.insets.top + EDGE;
        const bottomLimit = v.h - v.insets.bottom - EDGE;
        const availTop = next.top - GAP - topLimit;
        const availBottom = bottomLimit - (next.top + next.height) - GAP;
        // what we would like to have free: the whole card, but never more than the screen can give
        const need = Math.min(cardHRef.current, bottomLimit - topLimit - next.height - GAP);
        if (need <= Math.max(availTop, availBottom)) return;
        const sc = document.scrollingElement || document.documentElement;
        const canDown = sc.scrollHeight - sc.clientHeight - sc.scrollTop;
        const canUp = sc.scrollTop;
        const needBelow = need - availBottom;
        const needAbove = need - availTop;
        const tryBelow = () => {
          const d = Math.min(needBelow, canDown, next.top - topLimit);
          if (d > 1) window.scrollBy({ top: d, behavior: "auto" });
          return d > 1;
        };
        const tryAbove = () => {
          const d = Math.min(needAbove, canUp, bottomLimit - (next.top + next.height));
          if (d > 1) window.scrollBy({ top: -d, behavior: "auto" });
          return d > 1;
        };
        // target in the top half: put the card below it; otherwise above it
        if (next.top + next.height / 2 <= v.h / 2) {
          if (!tryBelow()) tryAbove();
        } else if (!tryAbove()) tryBelow();
      }
    }
  }, [target, readView]);

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(measure);
  }, [measure]);

  // Switch tab (if needed), wait for the target, scroll to it, then measure it.
  useEffect(() => {
    if (!open || !target) return;
    let cancelled = false;
    let raf = 0;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    adjustedRef.current = false;
    if (tabKey) cbRef.current.onRequestTab?.(tabKey);

    const start = performance.now();
    const find = () => {
      if (cancelled) return;
      const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
      if (el && el.getBoundingClientRect().width > 0) {
        el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
        later(
          () => {
            if (cancelled) return;
            measure();
            later(() => {
              if (!cancelled) makeRoom();
            }, reduced ? 60 : 450);
            observerRef.current?.disconnect();
            if (typeof ResizeObserver !== "undefined") {
              observerRef.current = new ResizeObserver(() => scheduleMeasure());
              observerRef.current.observe(el);
            }
          },
          reduced ? 0 : 380
        );
        return;
      }
      if (performance.now() - start > FIND_TIMEOUT_MS) {
        // Target never showed up: skip this step instead of getting stuck.
        const { currentStep: cur, total } = navRef.current;
        if (cur < total - 1) cbRef.current.onStepChange(cur + 1);
        else cbRef.current.onClose();
        return;
      }
      raf = requestAnimationFrame(find);
    };
    later(find, tabKey ? 250 : 0);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [open, currentStep, target, tabKey, measure, makeRoom, scheduleMeasure]);

  // Keep the spotlight glued to the target on scroll / resize / rotate.
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("orientationchange", scheduleMeasure);
    window.addEventListener("scroll", scheduleMeasure, true);
    const onVis = () => {
      if (document.visibilityState === "visible") scheduleMeasure();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("orientationchange", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, true);
      document.removeEventListener("visibilitychange", onVis);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [open, scheduleMeasure]);

  // Lock page scroll, handle the keyboard, and restore focus when the tour closes.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollBarComp = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollBarComp > 0) document.body.style.paddingRight = `${scrollBarComp}px`;

    lastFocusedRef.current = document.activeElement as HTMLElement | null;

    function onKey(e: KeyboardEvent) {
      const { currentStep: cur, total } = navRef.current;
      if (e.key === "Escape") cbRef.current.onClose();
      else if (e.key === "ArrowRight") {
        if (cur < total - 1) cbRef.current.onStepChange(cur + 1);
        else cbRef.current.onClose();
      } else if (e.key === "ArrowLeft") {
        if (cur > 0) cbRef.current.onStepChange(cur - 1);
      } else if (e.key === "Tab") {
        // Keep Tab inside the card while the tour is open (aria-modal).
        const nodes = cardRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
        if (!nodes || nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!active || !cardRef.current?.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      window.removeEventListener("keydown", onKey);
      const helpBtn = document.querySelector<HTMLElement>('[data-tour="help"]');
      (helpBtn || lastFocusedRef.current)?.focus?.();
    };
  }, [open]);

  // Move keyboard focus to the Next button on every step.
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => nextBtnRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(t);
  }, [open, currentStep]);

  // Track the card's natural height so we can pick a side that never covers the target.
  const stepId = step?.id;
  useLayoutEffect(() => {
    if (!open || !mounted) return;
    const el = contentRef.current;
    if (!el) return;
    const update = () => {
      cardHRef.current = el.offsetHeight;
      setCardH(el.offsetHeight);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, mounted, stepId]);

  // Re-measure when the card height or the screen changes (e.g. rotate, text wraps differently).
  useEffect(() => {
    if (open && mounted) scheduleMeasure();
  }, [open, mounted, cardH, scheduleMeasure]);

  const layout = useMemo(() => computeLayout(rect, cardH, view), [rect, cardH, view]);

  if (!open || !step || !mounted) return null;

  const total = steps.length;
  const isFirst = currentStep === 0;
  const isLast = currentStep === total - 1;

  const goNext = () => {
    if (isLast) onClose();
    else onStepChange(currentStep + 1);
  };
  const goBack = () => {
    if (currentStep > 0) onStepChange(currentStep - 1);
  };

  // Dockie's feelings: wave first, celebrate last, otherwise whatever the step says.
  const face = isLast ? "celebrate" : isFirst ? "happy" : step.face ?? "happy";
  const pose = isLast ? "cheer" : isFirst ? "wave" : step.pose ?? "point";
  const dockieMood = isLast ? "hop" : isFirst ? "wave" : "idle";

  // Progress pills, grouped by consecutive section.
  const groups: { key: string; start: number; count: number }[] = [];
  steps.forEach((st, i) => {
    const last = groups[groups.length - 1];
    if (last && steps[last.start].section === st.section) last.count += 1;
    else groups.push({ key: `${st.section ?? "step"}-${i}`, start: i, count: 1 });
  });

  const mascotBox = MASCOT[layout.mascot];
  const stageStyle: React.CSSProperties =
    layout.side === "top"
      ? { top: view.insets.top + EDGE }
      : { bottom: view.insets.bottom + EDGE };

  return createPortal(
    <div
      ref={rootRef}
      className="tour-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
    >
      {/* used only to read the device safe-area insets */}
      <div ref={probeRef} className="tour-probe" aria-hidden="true" />

      {/* Announces each step to screen readers */}
      <div className="tour-sr" aria-live="polite" aria-atomic="true">
        {`Step ${currentStep + 1} of ${total}. ${step.title}. ${step.text}`}
      </div>

      {/* Dimmed page with a soft, rounded hole around the target */}
      {rect ? (
        <div
          className="tour-hole tour-ring"
          aria-hidden="true"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            borderRadius: rect.radius,
          }}
        />
      ) : (
        <div className="tour-dim" aria-hidden="true" />
      )}

      <div className="tour-stage" style={stageStyle}>
        <div key={step.id} className="tour-card-wrap">
          <div className="tour-mascot">
            <Dockie mood={dockieMood} face={face} pose={pose} size={mascotBox.size} />
          </div>

          <div className="tour-shell">
            <div
              ref={cardRef}
              className="tour-card"
              style={layout.maxH ? { maxHeight: layout.maxH } : undefined}
            >
            <div ref={contentRef} className="tour-card__body">
              <div className="tour-meta">
                <div className="tour-meta__left">
                  {step.section && <span className="tour-chip">{step.section}</span>}
                  <span className="tour-count">
                    Step {currentStep + 1} of {total}
                  </span>
                </div>
                <button type="button" onClick={onClose} className="tour-skip">
                  Skip tour
                </button>
              </div>

              <h2 id={titleId} className="tour-title">
                {step.title}
              </h2>
              <p id={bodyId} className="tour-text">
                {step.text}
              </p>
              {step.tip && (
                <p className="tour-tip">
                  <Lightbulb size={18} className="tour-tip__icon" />
                  <span>{step.tip}</span>
                </p>
              )}

              <div
                className="tour-progress"
                role="progressbar"
                aria-label="Tour progress"
                aria-valuemin={1}
                aria-valuemax={total}
                aria-valuenow={currentStep + 1}
                aria-valuetext={`Step ${currentStep + 1} of ${total}`}
              >
                {groups.map((g) => (
                  <div
                    key={g.key}
                    className="tour-progress__group"
                    style={{ "--n": g.count } as React.CSSProperties}
                  >
                    {Array.from({ length: g.count }, (_, k) => {
                      const idx = g.start + k;
                      const state =
                        idx < currentStep ? "done" : idx === currentStep ? "current" : "todo";
                      return <span key={idx} className="tour-progress__pill" data-state={state} />;
                    })}
                  </div>
                ))}
              </div>

              <div className="tour-actions">
                <button
                  type="button"
                  onClick={goBack}
                  disabled={isFirst}
                  className="tour-btn tour-btn--secondary"
                >
                  <ChevronLeft size={16} />
                  Back
                </button>
                <button
                  type="button"
                  ref={nextBtnRef}
                  onClick={goNext}
                  className="tour-btn tour-btn--primary"
                >
                  {isLast ? "Finish" : "Next"}
                </button>
              </div>
            </div>
            </div>
            <span aria-hidden="true" className="tour-tail tour-tail--left" />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

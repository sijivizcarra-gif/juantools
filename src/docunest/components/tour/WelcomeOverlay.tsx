"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Dockie from "@/components/mascot/Dockie";
import { BRAND_NAME, MASCOT_NAME } from "@/lib/brand";

type WelcomeOverlayProps = {
  open: boolean;
  onStartTour: () => void;
  onDismiss: () => void;
};

const FULL_TEXT = `Hi, I'm ${MASCOT_NAME}. I can show you how to check links, convert files, and fix PDFs.`;

/** How long the welcome stays on screen before it fades away by itself. */
const AUTO_HIDE_MS = 7500;

export default function WelcomeOverlay({
  open,
  onStartTour,
  onDismiss,
}: WelcomeOverlayProps) {
  const [typed, setTyped] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [reduced, setReduced] = useState(false);

  const typeTimerRef = useRef<number | null>(null);
  const autoRef = useRef<number | null>(null);
  const leaveRef = useRef<number | null>(null);
  const leavingRef = useRef(false);
  const startBtnRef = useRef<HTMLButtonElement | null>(null);
  const uid = useId();
  const titleId = `${uid}-title`;
  const textId = `${uid}-text`;
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  useEffect(() => {
    setMounted(true);
    try {
      setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      setReduced(false);
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (typeTimerRef.current) window.clearInterval(typeTimerRef.current);
    if (autoRef.current) window.clearTimeout(autoRef.current);
    typeTimerRef.current = null;
    autoRef.current = null;
  }, []);

  const dismiss = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    clearTimers();
    setLeaving(true);
    leaveRef.current = window.setTimeout(() => onDismissRef.current(), 300);
  }, [clearTimers]);

  useEffect(() => {
    if (!open) return;
    leavingRef.current = false;
    setLeaving(false);

    if (reduced) {
      setTyped(FULL_TEXT);
    } else {
      setTyped("");
      let i = 0;
      typeTimerRef.current = window.setInterval(() => {
        i++;
        setTyped(FULL_TEXT.slice(0, i));
        if (i >= FULL_TEXT.length && typeTimerRef.current) {
          window.clearInterval(typeTimerRef.current);
          typeTimerRef.current = null;
        }
      }, 24);
    }

    autoRef.current = window.setTimeout(dismiss, AUTO_HIDE_MS);
    const focusT = window.setTimeout(() => startBtnRef.current?.focus({ preventScroll: true }), 60);

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") dismiss();
    }
    window.addEventListener("keydown", onKey);

    return () => {
      window.clearTimeout(focusT);
      clearTimers();
      window.removeEventListener("keydown", onKey);
      if (leaveRef.current) window.clearTimeout(leaveRef.current);
    };
  }, [open, reduced, dismiss, clearTimers]);

  /** Someone is reading or about to tap: do not close the welcome under their finger. */
  function holdOpen() {
    if (autoRef.current) window.clearTimeout(autoRef.current);
    autoRef.current = null;
  }

  function handleStartTour() {
    clearTimers();
    onStartTour();
  }

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="tour-welcome"
      onClick={dismiss}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={textId}
    >
      <div
        className="tour-welcome__box"
        data-leaving={leaving ? "true" : "false"}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={holdOpen}
        onFocusCapture={holdOpen}
      >
        <div className="tour-welcome__card">
          <h2 id={titleId} className="tour-title">
            Welcome to {BRAND_NAME}
          </h2>
          {/* screen readers get the full sentence at once; the typing effect is only for the eyes */}
          <p id={textId} className="tour-sr">
            {FULL_TEXT}
          </p>
          <p className="tour-text" aria-hidden="true">
            {typed}
            {!reduced && typed.length < FULL_TEXT.length && <span className="tour-caret">|</span>}
          </p>
          <span aria-hidden="true" className="tour-tail tour-tail--down" />
        </div>

        <div className="tour-welcome__dockie">
          <Dockie mood="wave" face="happy" pose="wave" size={170} />
        </div>

        <div className="tour-actions">
          <button type="button" onClick={dismiss} className="tour-btn tour-btn--secondary">
            Maybe later
          </button>
          <button
            type="button"
            ref={startBtnRef}
            onClick={handleStartTour}
            className="tour-btn tour-btn--primary"
          >
            Start tour
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

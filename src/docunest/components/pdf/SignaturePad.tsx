"use client";

import Button from "@/components/ui/Button";
import { useEffect, useRef, useState } from "react";
import { canvasToSignature, type SignatureImage } from "@/lib/signatureImage";

// The pad always works at this size; the screen just scales it, so nothing is lost on resize.
const PAD_W = 900;
const PAD_H = 300;
const INK = "#1c2340";
const LINE = 6;

type Props = {
  /** The signature that is currently chosen (used to show a drawing again after the window reopens). */
  value: SignatureImage | null;
  onChange: (img: SignatureImage | null) => void;
  disabled?: boolean;
};

export default function SignaturePad({ value, onChange, disabled }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const midRef = useRef<{ x: number; y: number } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [hasInk, setHasInk] = useState(false);

  // Show the signature again if the window was closed and reopened.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value || value.source !== "draw") return;
    let cancelled = false;
    const el = new Image();
    el.onload = () => {
      if (cancelled) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const k = Math.min((PAD_W * 0.9) / el.width, (PAD_H * 0.9) / el.height, 1);
      const w = el.width * k;
      const h = el.height * k;
      ctx.drawImage(el, (PAD_W - w) / 2, (PAD_H - h) / 2, w, h);
      setHasInk(true);
    };
    el.src = value.dataUrl;
    return () => {
      cancelled = true;
    };
    // Only on first show. Later changes come from this pad itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop the page from scrolling while a finger is on the pad (older iPhones ignore touch-action).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stop = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    canvas.addEventListener("touchstart", stop, { passive: false });
    canvas.addEventListener("touchmove", stop, { passive: false });
    return () => {
      canvas.removeEventListener("touchstart", stop);
      canvas.removeEventListener("touchmove", stop);
    };
  }, []);

  function point(e: { clientX: number; clientY: number }) {
    const canvas = canvasRef.current!;
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * PAD_W) / r.width,
      y: ((e.clientY - r.top) * PAD_H) / r.height,
    };
  }

  function setupCtx() {
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = LINE;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    return ctx;
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* some browsers refuse capture; drawing still works */
    }
    const p = point(e);
    const ctx = setupCtx();
    ctx.beginPath();
    ctx.arc(p.x, p.y, LINE / 2, 0, Math.PI * 2);
    ctx.fill();
    drawingRef.current = true;
    lastRef.current = p;
    midRef.current = p;
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    e.preventDefault();
    const ctx = setupCtx();
    const native = e.nativeEvent as PointerEvent;
    const events =
      typeof native.getCoalescedEvents === "function" && native.getCoalescedEvents().length > 0
        ? native.getCoalescedEvents()
        : [native];
    for (const ev of events) {
      const p = point(ev);
      const last = lastRef.current!;
      const mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
      const from = midRef.current!;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y);
      ctx.stroke();
      lastRef.current = p;
      midRef.current = mid;
    }
  }

  function finishStroke(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const ctx = setupCtx();
    if (lastRef.current && midRef.current) {
      ctx.beginPath();
      ctx.moveTo(midRef.current.x, midRef.current.y);
      ctx.lineTo(lastRef.current.x, lastRef.current.y);
      ctx.stroke();
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    lastRef.current = null;
    midRef.current = null;

    // A mouse that is released outside the window can still send a "click" to the dark area
    // behind it, which would close the options window. Swallow that one click.
    const wrap = wrapRef.current;
    const swallow = (ev: MouseEvent) => {
      if (wrap && ev.target instanceof Node && wrap.contains(ev.target)) return;
      ev.stopPropagation();
      ev.preventDefault();
    };
    window.addEventListener("click", swallow, true);
    setTimeout(() => window.removeEventListener("click", swallow, true), 60);

    const img = canvasToSignature(canvasRef.current!, "draw");
    setHasInk(img !== null);
    onChangeRef.current(img);
  }

  function clear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d")?.clearRect(0, 0, PAD_W, PAD_H);
    drawingRef.current = false;
    setHasInk(false);
    onChangeRef.current(null);
  }

  return (
    <div ref={wrapRef} className="space-y-2">
      <div className="relative bg-white rounded-md border-2 border-dashed border-line overflow-hidden">
        <canvas
          ref={canvasRef}
          width={PAD_W}
          height={PAD_H}
          role="img"
          aria-label="Signature pad. Draw your signature here with your finger or mouse."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="block w-full h-auto select-none cursor-crosshair"
          style={{
            aspectRatio: `${PAD_W} / ${PAD_H}`,
            touchAction: "none",
            WebkitTouchCallout: "none",
            WebkitUserSelect: "none",
            userSelect: "none",
          }}
        />
        {/* A faint signing line, only on screen. It is not part of the signature. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-4 right-4 bottom-[22%] border-b border-charcoal/15"
        />
        {!hasInk && (
          <p
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-bold text-charcoal/40"
          >
            Draw your signature here
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">Use your finger or your mouse.</p>
        <Button variant="ghost" size="sm"
          type="button"
          onClick={clear}
          disabled={disabled || !hasInk}>
          Clear
        </Button>
      </div>
    </div>
  );
}

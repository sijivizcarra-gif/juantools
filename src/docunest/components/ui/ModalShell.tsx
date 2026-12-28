"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

// Open windows, newest last. Only the newest one handles keys.
const stack: HTMLDivElement[] = [];
let savedOverflow = "";
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export type ModalShellProps = {
  children: ReactNode;
  /** Called when the dark area outside the window is clicked. Leave out to ignore those clicks. */
  onOverlayClick?: () => void;
  /** "center": centered window. "sheet": bottom sheet on phones, centered from sm up. */
  variant?: "center" | "sheet";
  size?: "md" | "lg";
  ariaLabel?: string;
  /** Called on Escape. Leave out if the window handles Escape itself or must stay open. */
  onEscape?: () => void;
  /** Extra classes for the window (for example a pop animation or spacing). */
  className?: string;
  /** Stacking class for the overlay. Default "z-[120]", above the bottom nav (100) and Math Workspace (110). */
  zClass?: string;
};

export function ModalCloseButton({
  onClick,
  className = "",
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close"
      className={`bg-white rounded-pill w-11 h-11 shrink-0 flex items-center justify-center font-extrabold text-muted transition hover:bg-sky/60 active:scale-95 ${className}`.trim()}
    >
      <X size={18} aria-hidden />
    </button>
  );
}

export default function ModalShell({
  children,
  onOverlayClick,
  variant = "center",
  size = "md",
  ariaLabel,
  className = "",
  zClass = "z-[120]",
  onEscape,
}: ModalShellProps) {
  const ref = useRef<HTMLDivElement>(null);
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;

  // Lock the page, move focus in, keep Tab inside, and give focus back on close.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const before = document.activeElement as HTMLElement | null;
    if (stack.length === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    stack.push(node);
    if (!node.contains(document.activeElement)) node.focus();

    function onKey(e: KeyboardEvent) {
      if (!node || stack[stack.length - 1] !== node) return;
      if (e.key === "Escape") escapeRef.current?.();
      if (e.key !== "Tab") return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0
      );
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      const outside = !node.contains(at) || at === node;
      if (!first) {
        e.preventDefault();
      } else if (e.shiftKey && (outside || at === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!node.contains(at) || at === last)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(node), 1);
      if (stack.length === 0) document.body.style.overflow = savedOverflow;
      if (before?.isConnected) before.focus();
    };
  }, []);

  // Without an explicit label, name the window after its heading.
  useEffect(() => {
    const node = ref.current;
    if (!node || ariaLabel) return;
    const heading = node.querySelector("h2, h3");
    if (heading) {
      if (!heading.id) heading.id = `dialog-title-${Math.random().toString(36).slice(2)}`;
      node.setAttribute("aria-labelledby", heading.id);
    }
  });

  const sheet = variant === "sheet";
  const width = size === "lg" ? "sm:max-w-lg" : "sm:max-w-md";
  return (
    <div
      className={`fixed inset-0 ${zClass} flex justify-center bg-black/50 backdrop-blur-sm animate-fade-in ${
        sheet ? "items-end sm:items-center p-0 sm:p-4" : "items-center p-4"
      }`}
      onClick={onOverlayClick}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={`bg-cream w-full ${width} shadow-md overflow-y-auto overscroll-contain ${
          sheet ? "max-h-[92dvh] rounded-t-lg sm:rounded-lg" : "max-h-[88dvh] rounded-lg"
        } ${className}`.trim()}
        style={sheet ? { paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

// components/mascot/MascotToast.tsx
"use client";

import { CircleCheck, OctagonAlert, TriangleAlert, Wrench, type LucideIcon } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Mascot, { type Mood, type Pose } from "@/components/Mascot";
import { useTour } from "@/components/tour/TourProvider";

/**
 * "Dockie Pop": a small pop-up where Dockie tells you a job is done.
 * It appears, stays a few seconds, then fades away by itself, or sooner when you press OK.
 * Danger pop-ups stay until you press OK. Only the box itself takes taps; the rest of the
 * screen stays usable underneath.
 *
 *  success → celebrating, cheering (file converted, PDF tool finished)
 *  caution → worried               (link is suspicious / could not be verified)
 *  danger  → alarmed               (link is dangerous)
 *  error   → sad                   (something went wrong)
 * A caller can also pass its own `mood` / `pose` (e.g. proud for a safe link).
 */
export type PopVariant = "success" | "caution" | "danger" | "error";

export type PopInput = {
  variant: PopVariant;
  title: string;
  text?: string;
  /** ms before it fades away. 0 = stays until OK is pressed. Defaults depend on the variant. */
  duration?: number;
  /** Optional face and arm pose. Defaults depend on the variant. */
  mood?: Mood;
  pose?: Pose;
};

type PopContextValue = { show: (input: PopInput) => void; hide: () => void };

// Safe default: if a component is rendered without the provider, calling show() does nothing
// instead of crashing the page.
const PopContext = createContext<PopContextValue>({ show: () => {}, hide: () => {} });

export function useMascotPop() {
  return useContext(PopContext);
}

const LOOK: Record<
  PopVariant,
  { mood: Mood; pose: Pose; card: string; title: string; btn: string; icon: LucideIcon; wrap: string; role: "status" | "alert"; ms: number }
> = {
  success: {
    mood: "celebrate",
    pose: "cheer",
    card: "bg-success-soft border-success-line",
    title: "text-success-strong",
    btn: "bg-success hover:bg-success-strong",
    icon: CircleCheck,
    wrap: "dockie-hop",
    role: "status",
    ms: 4500,
  },
  caution: {
    mood: "worried",
    pose: "rest",
    card: "bg-warning-soft border-warning-line",
    title: "text-warning-strong",
    btn: "bg-warning hover:bg-warning-strong",
    icon: TriangleAlert,
    wrap: "dockie-idle",
    role: "status",
    ms: 6000,
  },
  danger: {
    mood: "alarmed",
    pose: "alarm",
    card: "bg-danger-soft border-danger-line",
    title: "text-danger-strong",
    btn: "bg-danger hover:bg-danger-strong",
    icon: OctagonAlert,
    wrap: "dockie-shake",
    role: "alert",
    ms: 0, // stays until OK
  },
  error: {
    mood: "sad",
    pose: "shrug",
    card: "bg-white border-line",
    title: "text-charcoal",
    btn: "bg-charcoal hover:opacity-90",
    icon: Wrench,
    wrap: "dockie-idle",
    role: "alert",
    ms: 0, // stays until OK
  },
};

const LEAVE_MS = 250;

type Active = PopInput & { id: number };

export default function MascotToastProvider({ children }: { children: React.ReactNode }) {
  const { isTourActive } = useTour();
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState<Active | null>(null);
  const [leaving, setLeaving] = useState(false);
  const idRef = useRef(0);
  const hideTimer = useRef<number | undefined>(undefined);
  const removeTimer = useRef<number | undefined>(undefined);
  const tourRef = useRef(isTourActive);

  useEffect(() => {
    tourRef.current = isTourActive;
  }, [isTourActive]);

  useEffect(() => {
    setMounted(true);
    return () => {
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(removeTimer.current);
    };
  }, []);

  const clearTimers = () => {
    window.clearTimeout(hideTimer.current);
    window.clearTimeout(removeTimer.current);
  };

  const hide = useCallback(() => {
    clearTimers();
    setLeaving(true);
    removeTimer.current = window.setTimeout(() => {
      setActive(null);
      setLeaving(false);
    }, LEAVE_MS);
  }, []);

  const show = useCallback(
    (input: PopInput) => {
      // Never talk over the guided tour.
      if (tourRef.current) return;
      clearTimers();
      idRef.current += 1;
      setLeaving(false);
      setActive({ ...input, id: idRef.current });
      const ms = input.duration ?? LOOK[input.variant].ms;
      if (ms > 0) hideTimer.current = window.setTimeout(hide, ms);
    },
    [hide]
  );

  // Escape also closes the pop-up.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, hide]);

  // If a tour starts while a pop-up is showing, just tuck it away.
  useEffect(() => {
    if (isTourActive && active) hide();
  }, [isTourActive, active, hide]);

  const value = useMemo(() => ({ show, hide }), [show, hide]);
  const look = active ? LOOK[active.variant] : null;

  return (
    <PopContext.Provider value={value}>
      {children}
      {mounted &&
        active &&
        look &&
        createPortal(
          <div
            className="fixed inset-0 z-[9996] flex items-center justify-center px-4 pointer-events-none"
            style={{
              paddingTop: "env(safe-area-inset-top, 0px)",
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
          >
            <div
              key={active.id}
              role={look.role}
              aria-live={look.role === "alert" ? "assertive" : "polite"}
              className={`pointer-events-auto w-full max-w-xs flex flex-col items-center text-center gap-2 rounded-3xl border-2 px-5 pb-5 pt-4 shadow-md ${look.card} ${
                leaving ? "dockie-pop-out" : "dockie-pop-in"
              }`}
            >
              <span className={`block h-24 w-24 shrink-0 ${look.wrap}`} aria-hidden="true">
                <Mascot mood={active.mood ?? look.mood} pose={active.pose ?? look.pose} decorative />
              </span>
              <span className={`block font-extrabold text-base leading-snug ${look.title}`}>
                <look.icon size={18} aria-hidden className="inline mr-1.5 align-[-3px]" />
                {active.title}
              </span>
              {active.text && (
                <span className="block text-sm leading-snug text-charcoal/80">
                  {active.text}
                </span>
              )}
              <button
                type="button"
                onClick={hide}
                className={`mt-2 w-full min-h-[44px] rounded-2xl px-6 py-2.5 text-sm font-extrabold text-white transition active:scale-95 ${look.btn}`}
              >
                OK
              </button>
            </div>
          </div>,
          document.body
        )}
    </PopContext.Provider>
  );
}

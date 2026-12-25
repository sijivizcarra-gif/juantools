"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  STEPS,
  FULL_TOUR,
  TourStep,
  TourTab,
} from "@/components/tour/steps";
import { useLocalStorageFlag } from "@/hooks/useLocalStorageFlag";
import WelcomeOverlay from "@/components/tour/WelcomeOverlay";
import TourOverlay from "@/components/tour/TourOverlay";

type TourTabKey = "checker" | "converter" | "pdf";

type Progress = {
  global: boolean;
  link: boolean;
  converter: boolean;
  pdf: boolean;
};

type TourContextValue = {
  startTour: (scope?: TourTab | "full") => void;
  stopTour: () => void;
  currentStep: number;
  isTourActive: boolean;
  activeScope: TourTab | "full" | null;
  progress: Progress;
  /** true while the user has not finished any tour yet, so the help button should draw attention */
  shouldNudgeHelp: boolean;
  resetTips: () => void;
  requestTab: (tab: TourTabKey) => void;
  setRequestTabHandler: (
    handler: ((tab: TourTabKey) => void) | undefined
  ) => void;
  notifyStepComplete: (kind: "preview" | "download", toolId: string) => void;
};

const TourContext = createContext<TourContextValue>({
  startTour: () => {},
  stopTour: () => {},
  currentStep: 0,
  isTourActive: false,
  activeScope: null,
  progress: { global: false, link: false, converter: false, pdf: false },
  shouldNudgeHelp: false,
  resetTips: () => {},
  requestTab: () => {},
  setRequestTabHandler: () => {},
  notifyStepComplete: () => {},
});

export function useTour() {
  return useContext(TourContext);
}

const PROGRESS_KEY = "docunest_tour_v1";
const WELCOME_KEY = "docunest_welcomed";
/** Every contextual tip stores a flag under this prefix, so "Reset tips" can clear them all. */
const TIP_PREFIX = "docunest_tip_";

export default function TourProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { flag: welcomed, ready: welcomedReady, setFlag: setWelcomed } =
    useLocalStorageFlag(WELCOME_KEY);

  const [progress, setProgress] = useState<Progress>({
    global: false,
    link: false,
    converter: false,
    pdf: false,
  });
  const [progressReady, setProgressReady] = useState(false);

  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [activeScope, setActiveScope] = useState<TourTab | "full" | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [steps, setSteps] = useState<TourStep[]>([]);

  const tabHandlerRef = useRef<((tab: TourTabKey) => void) | undefined>(
    undefined
  );

  // Load progress
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Progress>;
        setProgress({
          global: !!parsed.global,
          link: !!parsed.link,
          converter: !!parsed.converter,
          pdf: !!parsed.pdf,
        });
      }
    } catch {
      /* ignore */
    }
    setProgressReady(true);
  }, []);

  // Show welcome only once, on first visit
  useEffect(() => {
    if (welcomedReady && !welcomed) setWelcomeOpen(true);
  }, [welcomedReady, welcomed]);

  const setRequestTabHandler = useCallback(
    (h: ((tab: TourTabKey) => void) | undefined) => {
      tabHandlerRef.current = h;
    },
    []
  );

  const requestTab = useCallback((tab: TourTabKey) => {
    tabHandlerRef.current?.(tab);
  }, []);

  const startTour = useCallback(
    (scope: TourTab | "full" = "full") => {
      setWelcomeOpen(false);
      setWelcomed(true);
      setActiveScope(scope);
      setCurrentStep(0);
      if (scope === "full") {
        setSteps(FULL_TOUR);
      } else {
        setSteps(STEPS[scope]);
      }
      setTourActive(true);
    },
    [setWelcomed]
  );

  const stopTour = useCallback(() => {
    setTourActive(false);
    // mark scope done
    if (activeScope) {
      setProgress((prev) => {
        const next: Progress = { ...prev };
        if (activeScope === "full") {
          next.global = true;
          next.link = true;
          next.converter = true;
          next.pdf = true;
        } else if (activeScope === "link") {
          next.link = true;
        } else if (activeScope === "converter") {
          next.converter = true;
        } else if (activeScope === "pdf") {
          next.pdf = true;
        }
        try {
          localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    }
    setActiveScope(null);
    setSteps([]);
  }, [activeScope]);

  const resetTips = useCallback(() => {
    const cleared: Progress = {
      global: false,
      link: false,
      converter: false,
      pdf: false,
    };
    setProgress(cleared);
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(cleared));
      // Clear every "first time" tip flag so the tips show up again.
      const doomed: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(TIP_PREFIX)) doomed.push(k);
      }
      doomed.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
  }, []);

  const notifyStepComplete = useCallback(
    (kind: "preview" | "download", toolId: string) => {
      // Per-tool first-time tip, remembered in localStorage
      try {
        const key = `${TIP_PREFIX}${kind}_${toolId}`;
        if (localStorage.getItem(key) === "true") return;
        localStorage.setItem(key, "true");
      } catch {
        /* ignore */
      }
      // Visual bubble is handled by the tool component; we just record it here.
    },
    []
  );

  const hasFinishedATour =
    progress.global || progress.link || progress.converter || progress.pdf;
  const shouldNudgeHelp = progressReady && !hasFinishedATour;

  const value = useMemo<TourContextValue>(
    () => ({
      startTour,
      stopTour,
      currentStep,
      isTourActive: tourActive,
      activeScope,
      progress,
      shouldNudgeHelp,
      resetTips,
      requestTab,
      setRequestTabHandler,
      notifyStepComplete,
    }),
    [
      startTour,
      stopTour,
      currentStep,
      tourActive,
      activeScope,
      progress,
      shouldNudgeHelp,
      resetTips,
      requestTab,
      setRequestTabHandler,
      notifyStepComplete,
    ]
  );

  return (
    <TourContext.Provider value={value}>
      {children}

      <WelcomeOverlay
        open={welcomeOpen}
        onStartTour={() => {
          setWelcomed(true);
          startTour("full");
        }}
        onDismiss={() => {
          setWelcomed(true);
          setWelcomeOpen(false);
        }}
      />

      <TourOverlay
        open={tourActive}
        steps={steps}
        currentStep={currentStep}
        onStepChange={setCurrentStep}
        onClose={stopTour}
        onRequestTab={requestTab}
      />
    </TourContext.Provider>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";

export function useLocalStorageFlag(key: string): {
  flag: boolean;
  ready: boolean;
  setFlag: (v: boolean) => void;
} {
  const [flag, setFlagState] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setFlagState(localStorage.getItem(key) === "true");
    } catch {
      /* ignore */
    }
    setReady(true);
  }, [key]);

  const setFlag = useCallback(
    (v: boolean) => {
      setFlagState(v);
      try {
        if (v) localStorage.setItem(key, "true");
        else localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    },
    [key]
  );

  return { flag, ready, setFlag };
}

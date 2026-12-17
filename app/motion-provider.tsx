"use client";

import type { ReactNode } from "react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type MotionPreference = {
  hydrated: boolean;
  motionEnabled: boolean;
  setMotionEnabled: (value: boolean) => void;
  toggleMotion: () => void;
};

const MotionPreferenceContext = createContext<MotionPreference | null>(null);

export function MotionProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [preference, setPreference] = useState<boolean | null>(null);
  const [systemReduced, setSystemReduced] = useState(false);
  const motionEnabled = preference ?? !systemReduced;

  // A hash link, scroll restoration or early swipe can reach a section
  // before hydration expands the sticky stories. Preserve that anchor.
  const initial = useRef<{ section: HTMLElement; top: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (window.scrollY > 0) {
      for (const section of document.querySelectorAll<HTMLElement>("main section[id]")) {
        const { top, bottom } = section.getBoundingClientRect();
        if (top <= 100 && bottom > 100) {
          initial.current = { section, top, y: window.scrollY };
          break;
        }
      }
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSystemReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    try {
      const stored = localStorage.getItem("motion-enabled");
      if (stored === "true" || stored === "false") setPreference(stored === "true");
    } catch {
      /* Storage is optional. */
    }
    setHydrated(true);
    return () => media.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    if (!hydrated || !initial.current) return;
    const { section, top, y } = initial.current;
    initial.current = null;
    if (motionEnabled && Math.abs(window.scrollY - y) < 2) {
      window.scrollBy({ top: section.getBoundingClientRect().top - top, behavior: "instant" });
    }
  }, [hydrated, motionEnabled]);

  useEffect(() => {
    if (!hydrated) return;
    if (preference === null) document.documentElement.removeAttribute("data-force-motion");
    else document.documentElement.setAttribute("data-force-motion", String(preference));
  }, [hydrated, preference]);

  const value = useMemo<MotionPreference>(() => {
    const setMotionEnabled = (enabled: boolean) => {
      setPreference(enabled);
      try {
        localStorage.setItem("motion-enabled", String(enabled));
      } catch {
        /* Optional. */
      }
    };
    return {
      hydrated,
      motionEnabled,
      setMotionEnabled,
      toggleMotion: () => setMotionEnabled(!motionEnabled),
    };
  }, [hydrated, motionEnabled]);

  return (
    <MotionPreferenceContext.Provider value={value}>{children}</MotionPreferenceContext.Provider>
  );
}

export function useMotionPreference(): MotionPreference {
  const ctx = useContext(MotionPreferenceContext);
  if (!ctx) {
    throw new Error("useMotionPreference must be used within <MotionProvider />");
  }
  return ctx;
}

"use client";

import "lenis/dist/lenis.css";
import Lenis from "lenis";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useState } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";

const LenisContext = createContext<Lenis | null>(null);

/** The active Lenis instance, or null when native scrolling is in use. */
export function useLenis() {
  return useContext(LenisContext);
}

/**
 * Smooth scrolling driven by the GSAP ticker so ScrollTrigger and Lenis share
 * one clock. Off for reduced motion and for touch-first devices, where native
 * momentum scrolling feels better and costs nothing.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const { hydrated, motionEnabled } = useMotionPreference();
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    if (!hydrated || !motionEnabled) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const instance = new Lenis({ lerp: 0.1, wheelMultiplier: 1, anchors: true });
    instance.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    setLenis(instance);

    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      instance.destroy();
      setLenis(null);
    };
  }, [hydrated, motionEnabled]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

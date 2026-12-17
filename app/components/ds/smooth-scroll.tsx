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
    setLenis(instance);

    return () => {
      gsap.ticker.remove(tick);
      instance.destroy();
      setLenis(null);
    };
  }, [hydrated, motionEnabled]);

  // A browser resolves #work against the unpinned server layout. Restore
  // that section once the story heights and font metrics are available.
  // Never take the camera back after a visitor has started navigating.
  useEffect(() => {
    if (!hydrated) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.matches("main section[id]") || target.id === "home") return;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const { signal } = controller;
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"]) {
      window.addEventListener(event, cancel, { passive: true, signal });
    }
    const frame = requestAnimationFrame(() => {
      document.fonts.ready.then(() => {
        if (signal.aborted) return;
        cancel();
        target.scrollIntoView({ behavior: "instant", block: "start" });
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancel();
    };
  }, [hydrated]);

  // Pinned stages grow once their motion starts (data-pin="on" makes them
  // tall), and late data (GitHub, fonts) moves the page too. Every trigger
  // below such a change would keep stale start and end points, so remeasure
  // all of them once the page height settles.
  useEffect(() => {
    let last = document.documentElement.scrollHeight;
    let timer = 0;
    // never remeasure mid-fling: a refresh redraws every stage at once, and on
    // a phone that burst during momentum scrolling is what runs out of memory
    let scrolledAt = 0;
    const onScroll = () => {
      scrolledAt = performance.now();
    };
    const settle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (performance.now() - scrolledAt < 400) return settle();
        const h = document.documentElement.scrollHeight;
        if (Math.abs(h - last) < 2) return;
        ScrollTrigger.refresh();
        last = document.documentElement.scrollHeight;
      }, 180);
    };
    // A refresh already measured this height. Avoid a second pass.
    const measured = () => {
      last = document.documentElement.scrollHeight;
    };
    const ro = new ResizeObserver(settle);
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    ScrollTrigger.addEventListener("refresh", measured);
    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      ScrollTrigger.removeEventListener("refresh", measured);
    };
  }, []);

  // iOS 26 keeps the backing stores of animated and will-change layers even
  // when they are far off screen, and every one of them counts against the
  // tab's 2 GB limit (a JetsamEvent showed the page dying there on a fast
  // fling). So on touch devices a whole section that is well away from the
  // viewport is taken out of rendering: its height is locked so nothing
  // below moves, and everything but its heading is display:none, which is
  // the only state that is sure to free its layers.
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("main section[id]")
    ).filter((s) => !s.parentElement?.closest("section"));
    const cull = (s: HTMLElement, far: boolean, height?: number, refresh = true) => {
      if (far === s.hasAttribute("data-cull")) return;
      if (far) {
        s.style.height = `${height ?? s.getBoundingClientRect().height}px`;
        s.setAttribute("data-cull", "");
        s.querySelectorAll<HTMLCanvasElement>("canvas[data-free]").forEach((c) => {
          c.width = 0;
          c.height = 0;
        });
      } else {
        s.removeAttribute("data-cull");
        s.style.height = "";
        if (!refresh) return;
        ScrollTrigger.getAll()
          .filter((st) => st.trigger instanceof Element && s.contains(st.trigger))
          .forEach((st) => st.refresh());
      }
    };
    // the observer's last word on each section; a remeasure can scroll the
    // page to the top for a moment, so never judge distance during one
    const near = new Map<HTMLElement, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const s = e.target as HTMLElement;
          near.set(s, e.isIntersecting);
          cull(s, !e.isIntersecting, e.boundingClientRect.height);
        }
      },
      { rootMargin: "150% 0px" }
    );
    // stages grow once their motion starts, so lock heights only after the
    // page has loaded and settled, or a section would come back taller than
    // the space it held and push the page around mid-scroll
    let started = false;
    let timer = 0;
    const start = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (started) return;
        started = true;
        sections.forEach((s) => io.observe(s));
      }, 2000);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    // a full remeasure must see every section laid out, then cull again
    // A global refresh already measures every trigger. Restore all sections
    // first, then read the new heights in one batch before hiding any again.
    const show = () => sections.forEach((s) => cull(s, false, undefined, false));
    const recull = () => {
      const far = sections.filter((s) => near.get(s) === false);
      const heights = far.map((s) => s.getBoundingClientRect().height);
      far.forEach((s, i) => cull(s, true, heights[i]));
    };
    ScrollTrigger.addEventListener("refreshInit", show);
    ScrollTrigger.addEventListener("refresh", recull);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", start);
      io.disconnect();
      ScrollTrigger.removeEventListener("refreshInit", show);
      ScrollTrigger.removeEventListener("refresh", recull);
      show();
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

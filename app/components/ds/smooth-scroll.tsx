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
    const ro = new ResizeObserver(settle);
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Phones kill a tab that holds too much paint memory. Every pinned stage is
  // a screen-sized stack of composited layers (3D boards, canvases, filters),
  // so hide a stage while its runway is more than a screen away: hidden
  // content keeps its layout (scroll positions stay exact) but drops its
  // backing stores, and it is shown again well before it scrolls into view.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const runway = e.target as HTMLElement;
          const far = !e.isIntersecting;
          if (far === runway.hasAttribute("data-far")) continue;
          runway.toggleAttribute("data-far", far);
          if (far) {
            // a hidden canvas still holds its full bitmap: give it back
            runway.querySelectorAll<HTMLCanvasElement>("canvas[data-free]").forEach((c) => {
              c.width = 0;
              c.height = 0;
            });
          } else {
            // coming back: let this stage's triggers redraw at the current scroll
            ScrollTrigger.getAll()
              .filter((st) => st.trigger instanceof Element && runway.contains(st.trigger))
              .forEach((st) => st.refresh());
          }
        }
      },
      { rootMargin: "120% 0px" }
    );
    const seen = new Set<Element>();
    const scan = () => {
      document.querySelectorAll("main .sticky").forEach((s) => {
        const runway = s.parentElement;
        if (!runway || seen.has(runway)) return;
        seen.add(runway);
        runway.setAttribute("data-runway", "");
        io.observe(runway);
      });
    };
    scan();
    const t = window.setTimeout(scan, 2500);
    return () => {
      window.clearTimeout(t);
      io.disconnect();
      seen.forEach((r) => {
        r.removeAttribute("data-runway");
        r.removeAttribute("data-far");
      });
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
    const cull = (s: HTMLElement, far: boolean) => {
      if (far === s.hasAttribute("data-cull")) return;
      if (far) {
        s.style.height = `${s.offsetHeight}px`;
        s.setAttribute("data-cull", "");
        s.querySelectorAll<HTMLCanvasElement>("canvas[data-free]").forEach((c) => {
          c.width = 0;
          c.height = 0;
        });
      } else {
        s.removeAttribute("data-cull");
        s.style.height = "";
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
          cull(s, !e.isIntersecting);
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
    const show = () => sections.forEach((s) => cull(s, false));
    const recull = () => sections.forEach((s) => cull(s, near.get(s) === false));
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

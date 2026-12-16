"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Mounts its children once the placeholder comes within `margin` of the
 * screen, or shortly after the page has loaded, so a section's code (loaded
 * with next/dynamic) stays out of the first load. The placeholder keeps the section's rough height so the page doesn't
 * jump and nav jumps still land in the right place.
 */
export function LazyMount({
  children,
  minHeight,
  margin = "1200px 0px",
}: {
  children: ReactNode;
  minHeight: string;
  margin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setShow(true);
      },
      { rootMargin: margin }
    );
    io.observe(el);
    // and in any case soon after the page has loaded: these sections are tall
    // pinned scenes, and growing from the placeholder while the reader is
    // already below them would shove the whole page (the dives between scenes
    // also re-join then). Mounting early keeps that growth out of sight.
    let idle = 0;
    let timer = 0;
    const mount = () => {
      io.disconnect();
      setShow(true);
    };
    const soon = () => {
      timer = window.setTimeout(() => {
        idle = typeof window.requestIdleCallback === "function"
          ? window.requestIdleCallback(mount, { timeout: 2000 })
          : 0;
        if (!idle) mount();
      }, 1500);
    };
    if (document.readyState === "complete") soon();
    else window.addEventListener("load", soon, { once: true });
    return () => {
      io.disconnect();
      window.removeEventListener("load", soon);
      window.clearTimeout(timer);
      if (idle && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
    };
  }, [margin]);

  return show ? <>{children}</> : <div ref={ref} aria-hidden style={{ minHeight }} />;
}

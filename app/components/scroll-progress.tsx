"use client";

import { useEffect, useRef } from "react";

/** Slim reading-progress bar pinned to the very top of the viewport. */
export function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let height = 0;
    const update = () => {
      frame = 0;
      const scrollTop = window.scrollY;
      const progress = height > 0 ? Math.max(0, Math.min(1, scrollTop / height)) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const measure = () => {
      height = document.documentElement.scrollHeight - window.innerHeight;
      onScroll();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div aria-hidden className="fixed inset-x-0 top-0 z-70 h-0.5 bg-transparent">
      <div
        ref={bar}
        className="h-full w-full origin-left"
        style={{
          transform: "scaleX(0)",
          background: "var(--gradient)",
          boxShadow: "0 0 8px var(--accent-glow)",
        }}
      />
    </div>
  );
}

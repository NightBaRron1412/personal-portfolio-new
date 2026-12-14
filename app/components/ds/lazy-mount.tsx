"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Mounts its children only once the placeholder comes within `margin` of the
 * screen, so a section's code (loaded with next/dynamic) stays out of the first
 * load. The placeholder keeps the section's rough height so the page doesn't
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
    return () => io.disconnect();
  }, [margin]);

  return show ? <>{children}</> : <div ref={ref} aria-hidden style={{ minHeight }} />;
}

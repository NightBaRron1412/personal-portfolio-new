"use client";

import { useEffect, useRef, useState, type ElementType } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * DecoderText: the title resolves letter by letter (left to right) out of a
 * blurred ember glow when it scrolls into view. Each letter is always the real
 * letter, so the line never shows garbled text or changes width mid-animation,
 * and the timing lives in CSS, so a throttled tab can't leave it half done.
 * SSR and no-JS render the plain text; reduced motion shows it at once.
 */
export function DecoderText({
  text,
  className,
  as: Tag = "span",
}: {
  text: string;
  className?: string;
  as?: ElementType;
}) {
  const ref = useRef<HTMLElement | null>(null);
  // plain: server / reduced motion; armed: hidden until seen; run: animating
  const [phase, setPhase] = useState<"plain" | "armed" | "run">("plain");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (prefersReducedMotion()) return;
    // Already on screen at mount (e.g. a reload mid-page): leave it as it is.
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;

    setPhase("armed");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setPhase("run");
      },
      { threshold: 0, rootMargin: "0px 0px -12% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [text]);

  if (phase === "plain") {
    return (
      <Tag ref={ref} className={className}>
        {text}
      </Tag>
    );
  }

  let n = 0;
  return (
    <Tag ref={ref} className={className} data-decode={phase}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(" ").map((word, w) => (
          <span key={w}>
            {w > 0 ? " " : null}
            <span className="whitespace-nowrap">
              {[...word].map((ch, i) => (
                <span
                  key={i}
                  className="ap-decode-ch"
                  style={{ animationDelay: `${n++ * 38}ms` }}
                >
                  {ch}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </Tag>
  );
}

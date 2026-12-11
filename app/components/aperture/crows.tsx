"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { gsap } from "@/lib/gsap";

// Crow in flight, facing right, wings raised. 64x40 box.
const CROW =
  "M1 24 C8 20 15 19 22 21 C24 13 30 5 43 1 C37 8 35 14 35 19 C41 17 49 16 55 18 L63 16 L58 21 C54 26 46 28 38 28 L35 33 L31 28 C23 28 11 27 1 24 Z";

export type CrowsApi = {
  /** Scatter the flock outward from a point given in 0..1 of the box (center by default). */
  burst: (x?: number, y?: number) => void;
};

const COUNT = 16;

/**
 * A flock of crow silhouettes that bursts out toward the viewer.
 * Purely decorative; does nothing until burst() is called.
 */
export const Crows = forwardRef<CrowsApi, { className?: string; count?: number }>(function Crows(
  { className, count = COUNT },
  ref,
) {
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useImperativeHandle(ref, () => ({
    burst(x = 0.5, y = 0.5) {
      const el = root.current;
      if (!el) return;
      tl.current?.kill();
      const { width, height } = el.getBoundingClientRect();
      const birds = Array.from(el.querySelectorAll<HTMLElement>("[data-crow]"));
      const wings = Array.from(el.querySelectorAll<SVGElement>("[data-wing]"));
      const t = gsap.timeline({ onComplete: () => gsap.set(birds, { autoAlpha: 0 }) });
      birds.forEach((b, i) => {
        const angle = (i / birds.length) * Math.PI * 2 + gsap.utils.random(-0.35, 0.35);
        const dist = Math.max(width, height) * gsap.utils.random(0.55, 0.95);
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist * 0.7 - height * 0.08;
        const flip = dx < 0 ? -1 : 1;
        t.fromTo(
          b,
          {
            x: width * x - 32,
            y: height * y - 20,
            scale: gsap.utils.random(0.25, 0.45),
            scaleX: 0,
            rotation: 0,
            autoAlpha: 0,
          },
          {
            x: width * x - 32 + dx,
            y: height * y - 20 + dy,
            scale: gsap.utils.random(1.1, 2.4),
            scaleX: flip,
            rotation: gsap.utils.random(-18, 18) + (dy < 0 ? -10 : 10) * flip,
            autoAlpha: 1,
            duration: gsap.utils.random(1.1, 1.7),
            ease: "power2.in",
          },
          gsap.utils.random(0, 0.25),
        );
      });
      t.fromTo(
        wings,
        { scaleY: 1 },
        { scaleY: 0.35, duration: 0.11, repeat: 15, yoyo: true, ease: "sine.inOut", transformOrigin: "50% 70%" },
        0,
      );
      t.to(birds, { autoAlpha: 0, duration: 0.35, ease: "power1.in" }, "-=0.45");
      tl.current = t;
    },
  }));

  return (
    <div ref={root} aria-hidden className={className} style={{ pointerEvents: "none", overflow: "hidden" }}>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          data-crow
          className="absolute top-0 left-0 h-10 w-16 text-black opacity-0 [filter:drop-shadow(0_0_6px_rgba(240,24,46,0.35))]"
        >
          <svg viewBox="0 0 64 40" className="h-full w-full" fill="currentColor">
            <path data-wing d={CROW} />
          </svg>
        </div>
      ))}
    </div>
  );
});

"use client";

import { useRef } from "react";
import { gsap } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";
import { BloodMoon } from "./blood-moon";
import { SkyCrows } from "./crows";

// The shader hands off to the full-resolution lunar plate. Let the moon
// leave through the top of the frame as the portrait rises underneath it.
export function Arrival() {
  const root = useRef<HTMLDivElement>(null);
  const moon = useRef<HTMLDivElement>(null);
  useMotionGSAP(
    ({ reduced }) => {
      if (reduced || !root.current || !moon.current) return;
      const flight = gsap.fromTo(
        moon.current,
        { yPercent: 0, opacity: 1 },
        {
          yPercent: -58,
          opacity: 0,
          ease: "power1.in",
          scrollTrigger: {
            trigger: root.current,
            start: "top 52%",
            end: "bottom 55%",
            scrub: true,
          },
        }
      );
      return () => {
        flight.scrollTrigger?.kill();
        flight.kill();
      };
    },
    { scope: root }
  );
  return (
    <div ref={root} aria-hidden className="ap-lunar relative mx-[calc(50%-50vw)] h-[66svh]">
      <div className="ap-lunar-disc pointer-events-none">
        <div ref={moon} className="absolute inset-0">
          <BloodMoon className="absolute inset-0" />
        </div>
      </div>
      <SkyCrows className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  );
}

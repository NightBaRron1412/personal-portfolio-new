"use client";

import { useEffect, useState } from "react";
import { useMotionPreference } from "../../motion-provider";
import { BloodMoon } from "./blood-moon";
import { SkyCrows } from "./crows";

/**
 * The world the eye drops you into. A fixed layer behind every section below
 * the hero: a crimson sky glow, the blood moon far off, drifting mist and a
 * few crows. The hero's dive ends on exactly this sky, so leaving the eye
 * never lands on a plain page. It only renders (and animates) once the hero
 * has scrolled away.
 */
export function GenjutsuWorld() {
  const { hydrated, motionEnabled } = useMotionPreference();
  const [on, setOn] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("home");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setOn(!e.isIntersecting || e.intersectionRatio < 0.98), {
      threshold: [0, 0.98],
    });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  return (
    <div aria-hidden data-on={on || undefined} className="ap-world pointer-events-none fixed inset-0 z-0">
      <div className="ap-world-sky" />
      <div className="ap-atmo absolute inset-0 overflow-hidden">
        <BloodMoon className="ap-world-moon" />
        <div className="ap-mist ap-mist-a ap-world-mist" />
        <div className="ap-mist ap-mist-b ap-world-mist" />
      </div>
      {hydrated && motionEnabled && on && <SkyCrows className="absolute inset-0 opacity-30" />}
      <div className="ap-world-vignette" />
    </div>
  );
}

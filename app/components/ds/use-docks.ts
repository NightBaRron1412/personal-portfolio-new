"use client";

import { useEffect, useState } from "react";

/**
 * Whether the floating corner docks (Spotify, HUD, back to top) should step
 * aside. They hide while the intro fills the screen (the hero has its own
 * buttons down there), while the footer is on screen (it has its own copyright
 * and "back to top"), and while the visitor scrolls down through content, so
 * they never sit on text being read. They come back on scroll up or after a
 * short pause.
 */
export function useDocksHidden(): boolean {
  const [inTrace, setInTrace] = useState(false);
  const [inHero, setInHero] = useState(true);
  const [inFooter, setInFooter] = useState(false);
  const [scrollingDown, setScrollingDown] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("home");
    const footer = document.querySelector("footer");
    const ios: IntersectionObserver[] = [];
    // The phone trace uses the space all the way to the bottom safe area.
    let disposeTrace: (() => void) | undefined;
    const about = document.getElementById("about");
    if (about) {
      const compact = window.matchMedia("(max-width: 1023px)");
      const io = new IntersectionObserver(([entry]) => setInTrace(entry.isIntersecting));
      const sync = () => {
        io.disconnect();
        if (compact.matches) io.observe(about);
        else setInTrace(false);
      };
      sync();
      compact.addEventListener("change", sync);
      ios.push(io);
      disposeTrace = () => compact.removeEventListener("change", sync);
    }
    if (hero) {
      const io = new IntersectionObserver(([e]) => setInHero(e.intersectionRatio > 0.3), {
        threshold: [0, 0.3, 0.6, 1],
      });
      io.observe(hero);
      ios.push(io);
    } else setInHero(false);
    if (footer) {
      const io = new IntersectionObserver(([e]) => setInFooter(e.isIntersecting));
      io.observe(footer);
      ios.push(io);
    }

    let last = window.scrollY;
    let idle = 0;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 6) return;
      setScrollingDown(y > last);
      last = y;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => setScrollingDown(false), 1400);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      disposeTrace?.();
      ios.forEach((io) => io.disconnect());
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(idle);
    };
  }, []);

  return inTrace || inHero || inFooter || scrollingDown;
}

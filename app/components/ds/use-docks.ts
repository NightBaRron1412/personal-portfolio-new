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
  const [inHero, setInHero] = useState(true);
  const [inFooter, setInFooter] = useState(false);
  const [scrollingDown, setScrollingDown] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("home");
    const footer = document.querySelector("footer");
    const ios: IntersectionObserver[] = [];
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
      ios.forEach((io) => io.disconnect());
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(idle);
    };
  }, []);

  return inHero || inFooter || scrollingDown;
}

"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { anchorFor, setNavigator } from "@/lib/navigate";
import { useLenis } from "../ds/smooth-scroll";
import { useReducedMotion } from "../ds/use-motion";
import { TomoeMark } from "./tomoe";

/**
 * Genjutsu transition for in-page jumps: a crimson ripple floods the screen,
 * a Sharingan spins in the dark, the page moves underneath, and the ripple
 * collapses back into the pupil. Registers itself as the site navigator.
 */
export function GenjutsuTransition() {
  const root = useRef<HTMLDivElement>(null);
  const red = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const instance = useLenis();
  // Lenis arrives after hydration. Re-registering at that moment used to
  // cancel a visitor's first click before the iris covered the screen.
  const scroll = useRef(instance);
  useEffect(() => {
    scroll.current = instance;
  }, [instance]);
  const reduced = useReducedMotion();
  const busy = useRef(false);

  useEffect(() => {
    if (reduced) {
      setNavigator(null);
      return;
    }
    const jump = (el: HTMLElement) => {
      const lenis = scroll.current;
      // The hero is pinned, so its element position includes the pin offset: go to the very top instead.
      if (el.id === "home") {
        if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
        else window.scrollTo({ top: 0, behavior: "instant" });
        return;
      }
      // Lenis already subtracts the target's scroll-margin and the root's
      // scroll-padding; adding them again here landed jumps ~200px low.
      const target = anchorFor(el);
      if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
      else target.scrollIntoView({ behavior: "instant", block: "start" });
    };
    let transition: gsap.core.Timeline | undefined;
    setNavigator((id) => {
      const el = document.getElementById(id);
      if (!el || !root.current) return false;
      if (busy.current) return true;
      busy.current = true;
      const open = "circle(0% at 50% 50%)";
      const full = "circle(150% at 50% 50%)";
      transition = gsap
        .timeline({
          onComplete: () => {
            busy.current = false;
            gsap.set(root.current, { autoAlpha: 0 });
          },
        })
        .set(root.current, { autoAlpha: 1 })
        .call(() => jump(el), [], 0.5)
        .fromTo(
          red.current,
          { clipPath: open },
          { clipPath: full, duration: 0.42, ease: "power3.in" },
          0
        )
        .fromTo(
          dark.current,
          { clipPath: open },
          { clipPath: full, duration: 0.4, ease: "power3.in" },
          0.1
        )
        .fromTo(
          mark.current,
          { scale: 0.2, rotation: -240, autoAlpha: 0 },
          { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.45, ease: "power3.out" },
          0.28
        )
        .to(
          mark.current,
          { scale: 0.1, rotation: 240, autoAlpha: 0, duration: 0.35, ease: "power3.in" },
          0.7
        )
        .to(dark.current, { clipPath: open, duration: 0.42, ease: "power3.inOut" }, 0.78)
        .to(red.current, { clipPath: open, duration: 0.42, ease: "power3.inOut" }, 0.86);
      return true;
    });
    const overlay = root.current;
    return () => {
      transition?.kill();
      if (overlay) gsap.set(overlay, { autoAlpha: 0 });
      busy.current = false;
      setNavigator(null);
    };
  }, [reduced]);

  return (
    <div
      ref={root}
      aria-hidden
      className="pointer-events-none invisible fixed inset-0 z-[95] opacity-0"
    >
      <div
        ref={red}
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#ff2a40_0%,#b3122a_45%,#3a0309_100%)]"
        style={{ clipPath: "circle(0% at 50% 50%)" }}
      />
      <div
        ref={dark}
        className="absolute inset-0 bg-obsidian"
        style={{ clipPath: "circle(0% at 50% 50%)" }}
      />
      <div
        ref={mark}
        className="absolute top-1/2 left-1/2 -mt-16 -ml-16 size-32 rounded-full bg-[#b3122a] p-0 text-black opacity-0 shadow-[0_0_80px_rgba(240,24,46,0.55)]"
      >
        <TomoeMark className="size-full" />
      </div>
    </div>
  );
}

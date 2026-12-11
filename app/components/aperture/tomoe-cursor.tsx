"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { useReducedMotion } from "../ds/use-motion";
import { TomoeMark } from "./tomoe";

const INTERACTIVE = "a, button, [role=button], label, summary, select, canvas";

/**
 * A small Sharingan that trails the pointer on mouse and trackpad devices.
 * It spins up and grows over anything clickable. Off for touch and reduced motion.
 */
export function TomoeCursor() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    if (!window.matchMedia("(pointer: fine) and (hover: hover)").matches) return;

    const html = document.documentElement;
    html.classList.add("ap-cursor");
    const xTo = gsap.quickTo(el, "x", { duration: 0.18, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.18, ease: "power3.out" });
    const spin = gsap.to(el.firstElementChild, { rotation: 360, duration: 4, ease: "none", repeat: -1 });
    let shown = false;
    let hot = false;

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!shown) {
        shown = true;
        gsap.set(el, { x: e.clientX, y: e.clientY });
        gsap.to(el, { autoAlpha: 1, duration: 0.2 });
      }
      xTo(e.clientX);
      yTo(e.clientY);
      const target = e.target as Element | null;
      const isHot = Boolean(target?.closest?.(INTERACTIVE));
      if (isHot !== hot) {
        hot = isHot;
        gsap.to(el, { scale: hot ? 1.7 : 1, duration: 0.35, ease: "back.out(2)" });
        gsap.to(spin, { timeScale: hot ? 5 : 1, duration: 0.4 });
      }
    };
    const leave = () => {
      shown = false;
      gsap.to(el, { autoAlpha: 0, duration: 0.2 });
    };
    const down = () => gsap.to(el, { scale: hot ? 1.3 : 0.8, duration: 0.12 });
    const up = () => gsap.to(el, { scale: hot ? 1.7 : 1, duration: 0.25, ease: "back.out(2)" });

    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      html.classList.remove("ap-cursor");
      spin.kill();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, [reduced]);

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none invisible fixed top-0 left-0 z-[120] -mt-3 -ml-3 size-6 opacity-0 mix-blend-normal"
    >
      <div className="size-full rounded-full bg-[#c8102e] text-black shadow-[0_0_14px_rgba(240,24,46,0.55)] ring-1 ring-black/60">
        <TomoeMark className="size-full" />
      </div>
    </div>
  );
}

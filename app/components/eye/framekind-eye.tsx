"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "../ds/use-motion";
import { FramekindEyeEngine, IRIS_HIT } from "./framekind/engine";

export { EYE_COUNT, EYE_NAMES } from "./framekind/engine";

export type EyeMode = "starting" | "webgl" | "static" | "unsupported";

export type FramekindEyeProps = {
  className?: string;
  /** Receives the live engine for controls (next, blink, glitch, ...). */
  engineRef?: RefObject<FramekindEyeEngine | null>;
  /** Cycle through every eye like the original playground (default) or hold `eye`. */
  cycle?: boolean;
  eye?: number;
  clickEvolves?: boolean;
  /** Eyes that a click steps through. Defaults to all 14. */
  sequence?: number[];
  /** Pause the animation loop (the last frame stays on screen). */
  paused?: boolean;
  onEyeChange?: (eye: number, cycling: boolean) => void;
  onMode?: (mode: EyeMode) => void;
};

/**
 * The Framekind ASCII eye (MIT, Framekind Labs), mounted as a React component.
 * Fills its parent. Decorative, so it is hidden from assistive tech.
 * Reduced motion draws one still frame of the held eye; no WebGL2 shows a dark plate.
 */
export function FramekindEye({
  className,
  engineRef,
  cycle = true,
  eye = 2,
  clickEvolves = true,
  sequence,
  paused = false,
  onEyeChange,
  onMode,
}: FramekindEyeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<FramekindEyeEngine | null>(null);
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<EyeMode>("starting");
  // the hand cursor and the ring only appear over the iris, the part a click acts on
  const [overIris, setOverIris] = useState(false);
  const [irisSize, setIrisSize] = useState(0);
  const cbs = useRef({ onEyeChange, onMode });
  cbs.current = { onEyeChange, onMode };
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const syncRef = useRef<() => void>(() => {});

  // Create the engine once per reduced-motion mode.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let eng: FramekindEyeEngine;
    try {
      eng = new FramekindEyeEngine(canvas, {
        cycle: reduced ? false : cycle,
        eye,
        clickEvolves,
        sequence,
        cursorTracking: !reduced,
        fontFamily: monoFontStack(),
        onEyeChange: (e, c) => cbs.current.onEyeChange?.(e, c),
      });
    } catch {
      setMode("unsupported");
      cbs.current.onMode?.("unsupported");
      return;
    }
    engine.current = eng;
    if (engineRef) engineRef.current = eng;
    const m: EyeMode = reduced ? "static" : "webgl";
    setMode(m);
    cbs.current.onMode?.(m);

    // Redraw the atlas once the web font is ready (first paint may use a fallback mono).
    document.fonts?.ready.then(() => {
      if (engine.current === eng) eng.rebuildAtlas(monoFontStack());
    });

    const ro = new ResizeObserver(() => eng.resize());
    ro.observe(canvas);

    // Only run while on screen and the tab is visible.
    let intersecting = true;
    let docVisible = !document.hidden;
    const sync = () => {
      const live = !reduced && !pausedRef.current && intersecting && docVisible;
      if (live) eng.start();
      else eng.stop();
    };
    const io = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      sync();
    });
    io.observe(canvas);
    const onVis = () => {
      docVisible = !document.hidden;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);
    syncRef.current = sync;
    sync();

    return () => {
      syncRef.current = () => {};
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      eng.dispose();
      if (engine.current === eng) engine.current = null;
      if (engineRef && engineRef.current === eng) engineRef.current = null;
    };
    // Options below are applied live in the next effect; only motion preference rebuilds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useEffect(() => {
    syncRef.current();
  }, [paused]);

  useEffect(() => {
    engine.current?.setClickEvolves(clickEvolves);
  }, [clickEvolves]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !clickEvolves) return;
    const fit = () => {
      const r = cv.getBoundingClientRect();
      setIrisSize(2 * IRIS_HIT * Math.min(r.width, r.height));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = cv.getBoundingClientRect();
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      setOverIris(d < IRIS_HIT * Math.min(r.width, r.height));
    };
    const out = () => setOverIris(false);
    cv.addEventListener("pointermove", move, { passive: true });
    cv.addEventListener("pointerleave", out);
    return () => {
      ro.disconnect();
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerleave", out);
    };
  }, [clickEvolves]);

  return (
    <div aria-hidden className={cn("relative overflow-hidden bg-[#030407]", className)} data-eye-mode={mode}>
      <canvas
        ref={canvasRef}
        className={cn("block h-full w-full", clickEvolves && overIris && "cursor-pointer")}
        style={{ touchAction: "pan-y" }}
      />
      {clickEvolves && irisSize > 0 ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[rgba(255,60,80,0.55)] shadow-[0_0_24px_rgba(240,24,46,0.35),inset_0_0_24px_rgba(240,24,46,0.25)] transition-[opacity,transform] duration-500 ease-out",
            overIris ? "scale-100 opacity-100" : "scale-[1.08] opacity-0",
          )}
          style={{ width: irisSize, height: irisSize }}
        />
      ) : null}
    </div>
  );
}

function monoFontStack() {
  const fromVar =
    typeof window === "undefined"
      ? ""
      : getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim();
  const fallback = '"JetBrains Mono", "Cascadia Mono", "Consolas", "Courier New", monospace';
  return fromVar ? `${fromVar}, ${fallback}` : fallback;
}

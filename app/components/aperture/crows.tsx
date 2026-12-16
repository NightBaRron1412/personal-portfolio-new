"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { canvasDpr } from "@/lib/canvas-dpr";
import { useReducedMotion } from "../ds/use-motion";
import { CrowBurst, CrowSky, loadCrowAtlas } from "./crow-engine";

export type CrowsApi = {
  /** Scatter the flock outward from a point given in 0..1 of the box (center by default). */
  burst: (x?: number, y?: number) => void;
};

/** Crimson rim and glow around the whole silhouette, applied once to the canvas. */
const RIM =
  "drop-shadow(0 0 0.6px rgba(255,90,110,0.95)) drop-shadow(0 0 5px rgba(240,24,46,0.7)) drop-shadow(0 0 14px rgba(240,24,46,0.32))";

type Scene = {
  resize: (w: number, h: number) => void;
  step: (dt: number) => void;
  draw: (c: CanvasRenderingContext2D) => void;
};

/** Sizes a canvas to its box at up to 2x DPR and keeps the scene told about it. */
function useCanvasScene(scene: Scene) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    loadCrowAtlas();
    ctx.current = el.getContext("2d");
    const fit = () => {
      const { width, height } = el.getBoundingClientRect();
      const dpr = canvasDpr();
      el.width = Math.max(1, Math.round(width * dpr));
      el.height = Math.max(1, Math.round(height * dpr));
      ctx.current?.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.resize(width, height);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scene]);
  return { canvas, ctx };
}

/** Run fn every frame while `on` is true; dt in seconds, capped so tab switches don't jump. */
function frameLoop(fn: (dt: number) => boolean | void) {
  let raf = 0;
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (fn(dt) === false) return;
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/**
 * A murder of crows that bursts out toward the viewer. Draws nothing until
 * burst() is called, and stops its frame loop once the last bird is gone.
 */
export const Crows = forwardRef<CrowsApi, { className?: string; count?: number }>(function Crows(
  { className, count = 14 },
  ref
) {
  const [scene] = useState(() => new CrowBurst());
  const { canvas, ctx } = useCanvasScene(scene);
  const reduced = useReducedMotion();
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

  useImperativeHandle(
    ref,
    () => ({
      burst(x = 0.5, y = 0.5) {
        if (reduced || !ctx.current) return;
        scene.burst(x, y, count);
        stop.current?.();
        stop.current = frameLoop((dt) => {
          scene.step(dt);
          if (ctx.current) scene.draw(ctx.current);
          return scene.active;
        });
      },
    }),
    [reduced, count, scene, ctx]
  );

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={className}
      style={{ pointerEvents: "none", width: "100%", height: "100%", filter: RIM }}
    />
  );
});

/** A few crows crossing the sky behind the hero, flapping and gliding. Off for reduced motion. */
export function SkyCrows({ className }: { className?: string }) {
  const [sky] = useState(() => new CrowSky());
  const { canvas, ctx } = useCanvasScene(sky);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = canvas.current;
    const c2d = ctx.current;
    if (!el || !c2d || reduced) return;
    let visible = true;
    let stop: (() => void) | null = null;
    const run = () => {
      stop?.();
      stop =
        visible && !document.hidden
          ? frameLoop((dt) => {
              sky.step(dt);
              sky.draw(c2d);
            })
          : null;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      stop?.();
      io.disconnect();
      document.removeEventListener("visibilitychange", run);
      c2d.clearRect(0, 0, el.width, el.height);
    };
  }, [reduced, canvas, ctx, sky]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={className}
      style={{
        pointerEvents: "none",
        width: "100%",
        height: "100%",
        filter: RIM,
        visibility: reduced ? "hidden" : undefined,
      }}
    />
  );
}

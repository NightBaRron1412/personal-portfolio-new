"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../ds/use-motion";
import { CrowSky, loadCrowAtlas } from "./crow-engine";

type Scene = {
  resize: (w: number, h: number) => void;
  step: (dt: number) => void;
  draw: (c: CanvasRenderingContext2D) => void;
};

/** Sizes a canvas to its box within a half-megapixel budget and keeps the scene told about it. */
function useCanvasScene(scene: Scene, reduced: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el || reduced) return;
    loadCrowAtlas();
    ctx.current = el.getContext("2d");
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) {
        el.width = el.height = 0;
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(500000 / (width * height)));
      el.width = Math.max(1, Math.round(width * dpr));
      el.height = Math.max(1, Math.round(height * dpr));
      ctx.current?.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.resize(width, height);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      el.width = el.height = 0;
    };
  }, [scene, reduced]);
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

/** A few crows crossing the sky behind the hero, flapping and gliding. Off for reduced motion. */
export function SkyCrows({ className }: { className?: string }) {
  const [sky] = useState(() => new CrowSky());
  const reduced = useReducedMotion();
  const { canvas, ctx } = useCanvasScene(sky, reduced);

  useEffect(() => {
    const el = canvas.current;
    const c2d = ctx.current;
    if (!el || !c2d || reduced) return;
    let visible = false;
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
        visibility: reduced ? "hidden" : undefined,
      }}
    />
  );
}

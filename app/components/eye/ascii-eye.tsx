"use client";

import type { RefObject } from "react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  autopilotGaze,
  blinkOpenness,
  clamp,
  damp,
  type EyeStage,
  glitchIntensity,
  nextStage,
  pointerToGaze,
} from "@/lib/eye-math";
import { cn } from "@/lib/utils";
import { useMotionPreference } from "../../motion-provider";
import { EyeFallback } from "./eye-fallback";
import { EyeRenderer, type EyeFrame } from "./renderer";

export type EyeApi = {
  blink: () => void;
  glitch: () => void;
  /** Glitch, then move to the next iris stage. */
  evolve: () => void;
  setStage: (s: EyeStage) => void;
  /** 0..1, how far the camera has pushed into the pupil (scroll driven). */
  setDive: (v: number) => void;
};

export type EyeStats = { frameMs: number; grid: [number, number]; mode: "webgl" | "static" | "fallback" };

type AsciiEyeProps = {
  className?: string;
  apiRef?: RefObject<EyeApi | null>;
  initialStage?: EyeStage;
  onStageChange?: (s: EyeStage) => void;
  /** Glyph cells across the canvas. */
  columns?: number;
  bloom?: number;
  /** Follow the pointer anywhere in the window (hero) or only over the canvas. */
  trackWindow?: boolean;
  /** Click the canvas to evolve. */
  clickToEvolve?: boolean;
  paused?: boolean;
  onStats?: (s: EyeStats) => void;
};

const STAGE_FADE = 0.55; // seconds
const IDLE_AFTER = 2; // seconds without pointer movement before autopilot

/**
 * The Aperture eye: an original ASCII-rendered eye that follows the pointer,
 * blinks, squints when you aim at the pupil, glitches and evolves through
 * four iris stages. Decorative: aria-hidden, real content lives in HTML.
 *
 * Reduced motion: renders one still frame and never starts a loop.
 * No WebGL2 (or a lost context): a static 2D ASCII frame.
 */
export function AsciiEye({
  className,
  apiRef,
  initialStage = 0,
  onStageChange,
  columns = 136,
  bloom = 0.9,
  trackWindow = false,
  clickToEvolve = true,
  paused = false,
  onStats,
}: AsciiEyeProps) {
  const { hydrated, motionEnabled } = useMotionPreference();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<EyeRenderer | null>(null);
  const [mode, setMode] = useState<"pending" | "webgl" | "fallback">("pending");
  const [stage, setStageState] = useState<EyeStage>(initialStage);

  // Mutable animation state, read by the frame loop without re-rendering React.
  const s = useRef({
    t: 0,
    gaze: [0, 0] as [number, number],
    target: [0, 0] as [number, number],
    lastMove: -99,
    squint: 0,
    squintTarget: 0,
    blinkAt: -99,
    nextBlink: 3,
    glitchAt: -99,
    stageA: initialStage as number,
    stageB: initialStage as number,
    stageMix: 0,
    stageFadeAt: -99,
    dive: 0,
    frameMs: 0,
  });
  const cb = useRef({ onStageChange, onStats });
  cb.current = { onStageChange, onStats };
  const live = hydrated && motionEnabled && !paused;
  const liveRef = useRef(live);
  liveRef.current = live;
  const reducedRef = useRef(!motionEnabled);
  reducedRef.current = !motionEnabled;
  /** Re-render the still frame after an input changes while no loop is running. */
  const redraw = useRef<() => void>(() => {});

  const commitStage = (next: EyeStage) => {
    const st = s.current;
    if (!liveRef.current) {
      st.stageA = st.stageB = next;
      st.stageMix = 0;
    } else {
      st.stageA = st.stageMix > 0.5 ? st.stageB : st.stageA;
      st.stageB = next;
      st.stageMix = 0;
      st.stageFadeAt = st.t;
    }
    redraw.current();
    setStageState(next);
    cb.current.onStageChange?.(next);
  };
  const stageRef = useRef(stage);
  stageRef.current = stage;

  const api: EyeApi = {
    blink: () => {
      s.current.blinkAt = s.current.t;
    },
    glitch: () => {
      s.current.glitchAt = s.current.t;
    },
    evolve: () => {
      s.current.glitchAt = s.current.t;
      commitStage(nextStage(stageRef.current));
    },
    setStage: (n) => commitStage(n),
    setDive: (v) => {
      s.current.dive = clamp(v, 0, 1);
      redraw.current();
    },
  };
  useImperativeHandle(apiRef, () => api);

  // Create the renderer once the font is ready.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    const family =
      getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim() ||
      "ui-monospace, monospace";
    const init = async () => {
      try {
        await document.fonts?.load(`700 84px ${family}`);
      } catch {
        /* the fallback mono font is fine */
      }
      if (disposed) return;
      try {
        rendererRef.current = new EyeRenderer(canvas, { columns, bloom, fontFamily: family });
        setMode("webgl");
      } catch (err) {
        console.warn("[eye] falling back to the static frame:", err);
        setMode("fallback");
      }
    };
    void init();
    const onLost = () => setMode("fallback");
    canvas.addEventListener("webglcontextlost", onLost);
    return () => {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
    // columns and bloom are applied live below; the renderer is created once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode === "fallback") cb.current.onStats?.({ frameMs: 0, grid: [0, 0], mode: "fallback" });
  }, [mode]);

  useEffect(() => {
    rendererRef.current?.setOptions({ columns, bloom });
    redraw.current();
  }, [columns, bloom, mode]);

  // Pointer: gaze target and squint when aiming at the pupil.
  useEffect(() => {
    if (mode !== "webgl") return;
    const canvas = canvasRef.current!;
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const st = s.current;
      st.target = pointerToGaze(e.clientX, e.clientY, rect, trackWindow ? 1.2 : 1.6);
      st.lastMove = st.t;
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      st.squintTarget = Math.hypot(dx, dy) < Math.min(rect.width, rect.height) * 0.09 ? 1 : 0;
    };
    const onLeave = () => {
      s.current.squintTarget = 0;
    };
    const el: Window | HTMLCanvasElement = trackWindow ? window : canvas;
    el.addEventListener("pointermove", onMove as EventListener, { passive: true });
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove as EventListener);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [mode, trackWindow]);

  // Frame loop (or a single still frame when motion is off).
  useEffect(() => {
    if (mode !== "webgl") return;
    const r = rendererRef.current!;
    const canvas = canvasRef.current!;
    let raf = 0;
    let intersecting = true;
    let docVisible = !document.hidden;
    const visible = () => intersecting && docVisible;
    let prev = performance.now();
    let avg = 16;
    let statsAt = 0;

    const frame = (): EyeFrame => {
      const st = s.current;
      const fade = st.stageFadeAt < 0 ? 1 : clamp((st.t - st.stageFadeAt) / STAGE_FADE, 0, 1);
      st.stageMix = st.stageA === st.stageB ? 0 : fade * fade * (3 - 2 * fade);
      if (fade >= 1 && st.stageA !== st.stageB) {
        st.stageA = st.stageB;
        st.stageMix = 0;
      }
      return {
        time: st.t,
        gaze: st.gaze,
        open: blinkOpenness(st.t - st.blinkAt),
        squint: st.squint,
        stageA: st.stageA,
        stageB: st.stageB,
        stageMix: st.stageMix,
        dive: st.dive,
        glitch: glitchIntensity(st.t - st.glitchAt),
      };
    };

    const still = () => {
      const st = s.current;
      if (reducedRef.current) {
        st.gaze = [0, 0];
        st.squint = 0;
      }
      st.blinkAt = st.glitchAt = -99;
      st.stageA = st.stageB;
      r.resize();
      r.render(frame());
      cb.current.onStats?.({ frameMs: 0, grid: r.gridSize, mode: "static" });
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const st = s.current;
      st.t += dt;
      if (st.t - st.lastMove > IDLE_AFTER) st.target = autopilotGaze(st.t);
      st.gaze = [damp(st.gaze[0], st.target[0], dt, 12), damp(st.gaze[1], st.target[1], dt, 12)];
      st.squint = damp(st.squint, st.squintTarget, dt, 10);
      if (st.t > st.nextBlink) {
        st.blinkAt = st.t;
        st.nextBlink = st.t + 4 + Math.random() * 3;
      }
      const t0 = performance.now();
      r.render(frame());
      avg = avg * 0.9 + (performance.now() - t0) * 0.1;
      if (now - statsAt > 500) {
        statsAt = now;
        cb.current.onStats?.({ frameMs: avg, grid: r.gridSize, mode: "webgl" });
      }
      if (visible() && liveRef.current) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf || !visible()) return;
      if (!liveRef.current) return still();
      prev = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(() => {
      r.resize();
      if (!liveRef.current) still();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      intersecting = e.isIntersecting;
      if (visible()) start();
    });
    io.observe(canvas);
    const onVis = () => {
      docVisible = !document.hidden;
      if (visible()) start();
    };
    document.addEventListener("visibilitychange", onVis);
    let pending = 0;
    redraw.current = () => {
      if (liveRef.current || pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (!liveRef.current) still();
      });
    };
    start();

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(pending);
      redraw.current = () => {};
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [mode, live]);

  return (
    <div className={cn("relative overflow-hidden bg-obsidian", className)} aria-hidden>
      <canvas
        ref={canvasRef}
        className={cn("block size-full", clickToEvolve && live && "cursor-crosshair")}
        onClick={clickToEvolve && live ? api.evolve : undefined}
        style={{ visibility: mode === "fallback" ? "hidden" : "visible" }}
      />
      {mode === "fallback" ? <EyeFallback className="absolute inset-0" /> : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EYE_COUNT, EYE_NAMES, FramekindEye, type EyeMode } from "../../components/eye/framekind-eye";
import type { FramekindEyeEngine } from "../../components/eye/framekind/engine";
import { Eyebrow } from "../../components/ds/eyebrow";
import { MotionToggle } from "../../components/motion-toggle";
import { cn } from "@/lib/utils";

const chip =
  "min-h-11 rounded-pill border border-hairline-strong bg-shell px-4 font-mono text-[12px] tracking-[0.04em] text-ink-muted transition-colors duration-300 ease-spring hover:text-ink focus-visible:outline-2 focus-visible:outline-ember";
const active = "border-ember-line bg-ember-soft text-ember-text";

/**
 * Review page for the eye: the Framekind ASCII eye (MIT) with the playground's controls.
 * The production hero will mount the same <FramekindEye> without this UI.
 */
export function EyeLab() {
  const engine = useRef<FramekindEyeEngine | null>(null);
  const [eye, setEye] = useState(0);
  const [cycling, setCycling] = useState(true);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState<EyeMode>("starting");

  // Keep the SVG preview navigable when WebGL2 isn't available.
  const select = useCallback((index: number) => {
    if (engine.current) return engine.current.jumpToEye(index, true);
    setCycling(false);
    setEye((index + EYE_COUNT) % EYE_COUNT);
  }, []);

  const step = useCallback((delta: number) => {
    if (!engine.current) select(eye + delta);
    else if (delta > 0) engine.current.next();
    else engine.current.prev();
  }, [eye, select]);

  const toggleCycle = useCallback(() => {
    if (engine.current) return engine.current.toggleCycle();
    setCycling((value) => !value);
  }, []);

  useEffect(() => {
    engine.current?.setSpinSpeed(speed);
  }, [speed]);

  useEffect(() => {
    engine.current?.setSound(sound);
  }, [sound]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Leave keys alone on controls, so Space and Enter still press the focused button.
      const t = e.target as HTMLElement | null;
      if (t?.closest("button, input, select, textarea, a, [contenteditable], [role=button]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const eng = engine.current;

      if (e.code === "Space") {
        e.preventDefault();
        toggleCycle();
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        step(1);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        step(-1);
      } else {
        const k = e.key.toLowerCase();
        if (k === "r") eng?.replay();
        else if (k === "b") eng?.blink();
        else if (k === "g") eng?.glitch();
        else if (k === "m") setSound((s) => !s);
        else if (k === "p") setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, toggleCycle]);

  return (
    <div
      className="relative z-10 bg-obsidian font-body text-ink"
      onAnimationIteration={(event) => {
        if (mode === "unsupported" && cycling && event.animationName === "ap-still-eye-spin") {
          setEye((i) => (i + 1) % EYE_COUNT);
        }
      }}
    >
      <section className="relative flex min-h-svh flex-col sm:block sm:h-svh sm:min-h-[600px]">
        <FramekindEye
          engineRef={engine}
          className="relative h-[60svh] sm:absolute sm:inset-0 sm:h-auto"
          paused={paused}
          previewEye={eye}
          onEyeChange={(e, c) => {
            setEye(e);
            setCycling(c);
          }}
          onMode={setMode}
        />

        <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-4 p-5 sm:p-8">
          <div className="pointer-events-auto">
            <Eyebrow dot="live">Aperture lab · the eye</Eyebrow>
            <p className="mt-3 font-mono text-[13px] text-ink-faint" data-testid="eye-index">
              {String(eye + 1).padStart(2, "0")} / {EYE_COUNT} · {EYE_NAMES[eye]}
              {cycling ? " · cycling" : " · held"}
            </p>
          </div>
          <div className="pointer-events-auto flex items-center gap-3">
            <p className="font-mono text-[12px] text-ink-faint" data-testid="eye-stats">
              {mode}
            </p>
            <MotionToggle />
          </div>
        </header>

        <div className="relative z-10 grid gap-4 p-5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-linear-to-t sm:from-[#030407] sm:via-[#030407]/80 sm:to-transparent sm:p-8 sm:pt-20">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Eye">
            <button
              type="button"
              aria-pressed={cycling}
              onClick={() => {
                if (!cycling) toggleCycle();
              }}
              className={cn(chip, cycling && active)}
            >
              ⟳ Cycle all
            </button>
            {EYE_NAMES.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={!cycling && eye === i}
                onClick={() => select(i)}
                className={cn(chip, !cycling && eye === i && active)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={chip} onClick={() => step(-1)}>
              [←] Prev
            </button>
            <button type="button" className={chip} onClick={() => step(1)}>
              [→] Next
            </button>
            <button type="button" className={chip} onClick={() => engine.current?.replay()}>
              [R] Replay ability
            </button>
            <button type="button" className={chip} onClick={() => engine.current?.blink()}>
              [B] Blink
            </button>
            <button type="button" className={chip} onClick={() => engine.current?.glitch()}>
              [G] Glitch
            </button>
            <button type="button" className={cn(chip, sound && active)} aria-pressed={sound} onClick={() => setSound((s) => !s)}>
              [M] Sound: {sound ? "on" : "off"}
            </button>
            <button type="button" className={chip} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
              [P] {paused ? "Resume" : "Pause"}
            </button>
            <label className="ml-1 flex items-center gap-3 font-mono text-[12px] text-ink-muted">
              Spin
              <input
                id="eye-spin"
                type="range"
                min={0.2}
                max={2.5}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-28 accent-ember"
              />
              <span className="w-8 text-ink">{speed.toFixed(2)}</span>
            </label>
          </div>
          <p className="font-mono text-[12px] text-ink-faint">
            Move the pointer to steer the gaze. Aim at the pupil to make it squint. Click the eye to evolve. Space
            toggles cycle and hold.
          </p>
          <p className="font-mono text-[11px] text-ink-faint/70">
            Eye effect: ascii-naruto-dojutsu by Framekind Labs, MIT License.
          </p>
        </div>
      </section>
    </div>
  );
}

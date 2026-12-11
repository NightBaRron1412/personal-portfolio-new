"use client";

import { useEffect, useRef, useState } from "react";
import { AsciiEye, type EyeApi, type EyeStats } from "../../components/eye/ascii-eye";
import { Eyebrow } from "../../components/ds/eyebrow";
import { SmoothScroll } from "../../components/ds/smooth-scroll";
import { MotionToggle } from "../../components/motion-toggle";
import { useMotionGSAP } from "../../components/ds/use-motion";
import { ScrollTrigger } from "@/lib/gsap";
import { EYE_STAGES, type EyeStage } from "@/lib/eye-math";
import { cn } from "@/lib/utils";

const chip =
  "min-h-11 rounded-pill border border-hairline-strong bg-shell px-4 font-mono text-[12px] tracking-[0.04em] text-ink-muted transition-colors duration-300 ease-spring hover:text-ink focus-visible:outline-2 focus-visible:outline-ember";

/**
 * Phase 1 review page for the eye. Everything here is a dev control; the
 * production hero will use the same <AsciiEye> with no UI around it.
 */
export function EyeLab() {
  const api = useRef<EyeApi | null>(null);
  const diveApi = useRef<EyeApi | null>(null);
  const diveSection = useRef<HTMLElement>(null);
  const [stage, setStage] = useState<EyeStage>(0);
  const [columns, setColumns] = useState(136);
  const [bloom, setBloom] = useState(0.9);
  const [paused, setPaused] = useState(false);
  const [dive, setDive] = useState(0);
  const [stats, setStats] = useState<EyeStats | null>(null);

  useEffect(() => {
    api.current?.setDive(dive);
  }, [dive]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Leave keys alone on controls, so Space and Enter still press the focused button.
      const t = e.target as HTMLElement | null;
      if (t?.closest("button, input, select, textarea, a, [contenteditable], [role=button]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "b") api.current?.blink();
      else if (k === "g") api.current?.glitch();
      else if (k === "e") api.current?.evolve();
      else if (k === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (["1", "2", "3", "4"].includes(k)) api.current?.setStage((Number(k) - 1) as EyeStage);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Scroll dive preview: pin a full-screen eye and scrub the push into the pupil.
  useMotionGSAP(
    ({ reduced }) => {
      if (reduced || !diveSection.current) return;
      const st = ScrollTrigger.create({
        trigger: diveSection.current,
        start: "top top",
        end: "+=150%",
        pin: true,
        scrub: true,
        onUpdate: (self) => diveApi.current?.setDive(self.progress),
      });
      return () => st.kill();
    },
    { scope: diveSection },
  );

  const info = EYE_STAGES[stage];

  return (
    <SmoothScroll>
      <div className="relative z-10 bg-obsidian font-body text-ink">
        <section className="relative flex min-h-svh flex-col sm:block sm:h-svh sm:min-h-[560px]">
          <AsciiEye
            apiRef={api}
            className="relative h-[58svh] sm:absolute sm:inset-0 sm:h-auto"
            columns={columns}
            bloom={bloom}
            paused={paused}
            onStageChange={setStage}
            onStats={setStats}
          />

          <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-4 p-5 sm:p-8">
            <div className="pointer-events-auto">
              <Eyebrow dot="live">Aperture lab · phase 1 · the eye</Eyebrow>
              <p className="mt-3 font-mono text-[13px] text-ink-faint">
                {String(stage + 1).padStart(2, "0")} / 04 · {info.name} · {info.detail}
              </p>
            </div>
            <div className="pointer-events-auto flex items-center gap-3">
              <p className="font-mono text-[12px] text-ink-faint" data-testid="eye-stats">
                {stats
                  ? `${stats.mode} · ${stats.grid[0]}×${stats.grid[1]} cells · ${stats.frameMs.toFixed(2)} ms cpu`
                  : "starting"}
              </p>
              <MotionToggle />
            </div>
          </header>

          <div className="relative grid gap-4 p-5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-linear-to-t sm:from-obsidian sm:via-obsidian/80 sm:to-transparent sm:p-8 sm:pt-20">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Iris stage">
              {EYE_STAGES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={stage === s.id}
                  onClick={() => api.current?.setStage(s.id as EyeStage)}
                  className={cn(chip, stage === s.id && "border-ember-line bg-ember-soft text-ember-text")}
                >
                  {s.id + 1} · {s.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={chip} onClick={() => api.current?.evolve()}>
                [E] Evolve
              </button>
              <button type="button" className={chip} onClick={() => api.current?.blink()}>
                [B] Blink
              </button>
              <button type="button" className={chip} onClick={() => api.current?.glitch()}>
                [G] Glitch
              </button>
              <button type="button" className={chip} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
                [Space] {paused ? "Resume" : "Pause"}
              </button>
              <label className="ml-1 flex items-center gap-3 font-mono text-[12px] text-ink-muted">
                Cells
                <input
                  id="eye-columns"
                  type="range"
                  min={60}
                  max={200}
                  value={columns}
                  onChange={(e) => setColumns(Number(e.target.value))}
                  className="w-28 accent-ember"
                />
                <span className="w-8 text-ink">{columns}</span>
              </label>
              <label className="flex items-center gap-3 font-mono text-[12px] text-ink-muted">
                Bloom
                <input
                  id="eye-bloom"
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={bloom}
                  onChange={(e) => setBloom(Number(e.target.value))}
                  className="w-28 accent-ember"
                />
                <span className="w-8 text-ink">{bloom.toFixed(2)}</span>
              </label>
              <label className="flex items-center gap-3 font-mono text-[12px] text-ink-muted">
                Dive
                <input
                  id="eye-dive"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={dive}
                  onChange={(e) => setDive(Number(e.target.value))}
                  className="w-28 accent-ember"
                />
                <span className="w-8 text-ink">{dive.toFixed(2)}</span>
              </label>
            </div>
            <p className="font-mono text-[12px] text-ink-faint">
              Move the pointer to steer the gaze. Aim at the pupil to make it squint. Click the eye to evolve.
              Scroll down for the dive.
            </p>
          </div>
        </section>

        <section ref={diveSection} className="relative h-svh min-h-[560px]">
          <AsciiEye apiRef={diveApi} className="absolute inset-0" initialStage={3} clickToEvolve={false} />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 sm:p-8">
            <Eyebrow dot="idle">Scroll dive preview · pinned 150% · scrubbed</Eyebrow>
          </div>
        </section>

        <section className="grid min-h-[70svh] place-items-center px-6 text-center">
          <p className="max-w-2xl font-headline text-[clamp(28px,4vw,48px)] leading-[1.05] font-extrabold tracking-[-0.03em]">
            In the real hero, the dark pupil becomes the background of the About section.
          </p>
        </section>
      </div>
    </SmoothScroll>
  );
}

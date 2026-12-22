"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { useMotionGSAP } from "../ds/use-motion";
import { mountVram, type VramState } from "./vram-field";

const STEPS = [
  { before: "RCCL asks the driver for GPU memory", after: "RCCL asks the driver for GPU memory" },
  { before: "The driver hands it over as it is", after: "VRAM_CLEARED zeroes it first" },
  { before: "The handshake fields hold old data", after: "The handshake fields start at zero" },
  { before: "The handshake breaks and RCCL crashes", after: "The handshake completes" },
];

const END: Record<"before" | "after", VramState> = {
  before: { attempt: 1, clear: 0, link: 0 },
  after: { attempt: 0, clear: 1, link: 1 },
};

/** AMDGPU: run the same allocation with the patch off, then on. */
export function AllocationReplay() {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const field = useRef<((s: VramState) => void) | null>(null);
  const [patched, setPatched] = useState(false);
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState(false);
  const [step, setStep] = useState(STEPS.length);

  useEffect(() => {
    const el = root.current;
    if (!el || !svg.current) return;
    field.current ??= mountVram(svg.current);
    field.current(END.before);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setSeen(true);
      },
      { threshold: 0.45 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useMotionGSAP(
    ({ reduced }) => {
      const mode = patched ? "after" : "before";
      if (reduced || !seen) {
        field.current?.(END[mode]);
        setStep(STEPS.length);
        return;
      }
      const s: VramState = { attempt: 0, clear: 0, link: 0 };
      const tl = gsap.timeline({ onUpdate: () => field.current?.(s) });
      tl.call(() => setStep(1), [], 0.01).call(() => setStep(2), [], 0.7);
      if (patched) {
        tl.to(s, { clear: 1, duration: 1.7, ease: "power1.inOut" }, 0.7)
          .call(() => setStep(3), [], 2.3)
          .to(s, { link: 1, duration: 0.9, ease: "power2.inOut" }, 2.7)
          .call(() => setStep(4), [], 3.5);
      } else {
        tl.call(() => setStep(3), [], 1.4)
          .to(s, { attempt: 1, duration: 1.3, ease: "power1.in" }, 1.6)
          .call(() => setStep(4), [], 2.7);
      }
      field.current?.(s);
    },
    { scope: root, dependencies: [patched, run, seen] }
  );

  const play = (next: boolean) => {
    setPatched(next);
    setRun((n) => n + 1);
  };

  return (
    <div
      ref={root}
      className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14"
    >
      <svg ref={svg} viewBox="0 0 640 410" aria-hidden className="block h-auto w-full font-mono" />
      <div>
        <div role="group" aria-label="Replay the allocation" className="flex gap-6">
          {[false, true].map((on) => (
            <button
              key={String(on)}
              type="button"
              aria-pressed={patched === on}
              onClick={() => play(on)}
              className={cn(
                "min-h-11 border-b-2 font-body text-[15px] font-semibold transition-colors",
                patched === on
                  ? "border-ember text-ink"
                  : "border-transparent text-ink-muted hover:text-ink"
              )}
            >
              {on ? "With the patch" : "Before the patch"}
            </button>
          ))}
        </div>
        <ol className="mt-5 space-y-3.5">
          {STEPS.map((s, i) => (
            <li
              key={i}
              className={cn(
                "grid grid-cols-[1.5rem_minmax(0,1fr)] font-body text-[16px] leading-snug transition-colors duration-300 lg:text-[18px]",
                i < step ? "text-ink" : "text-ink-faint",
                i === 3 && step === 4 && "font-semibold",
                i === 3 && step === 4 && !patched && "text-ember-text"
              )}
            >
              <span className="font-mono text-[13px] leading-[1.6] text-ink-muted">{i + 1}</span>
              {patched ? s.after : s.before}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

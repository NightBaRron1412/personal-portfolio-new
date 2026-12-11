"use client";

import { useRef, useState } from "react";
import { profile } from "@/data/profile";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { useMotionGSAP } from "../ds/use-motion";

type SkillGroup = keyof typeof profile.skills;

type Layer = {
  group: SkillGroup;
  short: string;
  where: string;
  proof: { at: string; what: string }[];
};

/** From the metal up to the model: the order the story climbs. */
const LAYERS: Layer[] = [
  {
    group: "Firmware and Embedded",
    short: "Metal",
    where: "on the metal",
    proof: [
      { at: "AMD", what: "Linux kernel GPU drivers for ROCm" },
      { at: "Siemens EDA", what: "Bootloaders, AUTOSAR OS, Buildroot and board bring-up" },
      { at: "ATmega32-CTOS", what: "A layered MCAL and HAL driver library, from scratch" },
    ],
  },
  {
    group: "Protocols and Standards",
    short: "Wire",
    where: "on the wire",
    proof: [
      { at: "Valeo", what: "CAN and LIN integration and validation, MISRA C" },
      { at: "Valeo", what: "A Baby-LIN-II tool to record and analyze LIN signals" },
    ],
  },
  {
    group: "Languages",
    short: "Source",
    where: "in the source",
    proof: [
      { at: "AMD and Huawei", what: "Production C and C++ for drivers and solvers" },
      { at: "Valeo", what: "C#, WPF and Python for test and CI tooling" },
      { at: "Queen's University", what: "Taught C to first-year engineers" },
    ],
  },
  {
    group: "Debug and Tools",
    short: "Probe",
    where: "under the probe",
    proof: [
      { at: "AMD", what: "Root-causing kernel and driver issues from customers and QA" },
      { at: "Valeo", what: "Saleae and PicoScope analyzer support in the integration tester" },
    ],
  },
  {
    group: "System Design",
    short: "Cores",
    where: "across the cores",
    proof: [
      { at: "Huawei", what: "Deterministic OpenMP sparse Cholesky solver for OptVerse" },
      { at: "Tekomoro", what: "Perception, localization and planning for autonomous vehicles" },
    ],
  },
  {
    group: "Cloud and DevOps",
    short: "Fleet",
    where: "across the fleet",
    proof: [
      { at: "Huawei Cloud", what: "High-availability cloud systems and virtualized network functions" },
      { at: "Valeo", what: "CI automation for automotive test tools" },
    ],
  },
  {
    group: "AI and ML",
    short: "Model",
    where: "in the model",
    proof: [
      { at: "DeepParse", what: "Fine-tuned DeepSeek-R1 8B for log parsing, accepted at EASE 2026" },
      { at: "Queen's CritLab", what: "LLMs for formal verification and anomaly detection" },
      { at: "VehiPlus", what: "YOLOv5n object detection on a Raspberry Pi 4" },
    ],
  },
];

/**
 * Capabilities: "silicon to models". A readable system stack, metal at the
 * bottom and the model on top. On large screens the stack stays put while the
 * layers beside it scroll past; a crimson signal climbs the stack to the layer
 * being read, which shows its tools and where I used them. Phones get the same
 * layers as an accordion.
 */
export function ApCapabilities() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useMotionGSAP(
    () => {
      const blocks = gsap.utils.toArray<HTMLElement>("[data-layer]", root.current);
      const triggers = blocks.map((b, i) =>
        ScrollTrigger.create({
          trigger: b,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (self) => {
            if (self.isActive) setActive(i);
          },
        }),
      );
      return () => triggers.forEach((t) => t.kill());
    },
    { scope: root },
  );

  const jump = (i: number) => {
    const b = root.current?.querySelectorAll<HTMLElement>("[data-layer]")[i];
    if (!b) return;
    const y = b.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3;
    window.scrollTo({ top: y, behavior: "smooth" });
  };

  const n = LAYERS.length;

  return (
    <div ref={root}>
      <div className="hidden gap-16 lg:grid lg:grid-cols-12">
        {/* the stack: model on top, metal at the bottom */}
        <div className="col-span-5">
          <div className="sticky top-28">
            <div className="relative pl-8">
              {/* the signal: a rail with a crimson fill climbing to the active layer */}
              <span aria-hidden className="absolute top-0 bottom-0 left-2 w-px bg-hairline" />
              <span
                aria-hidden
                className="absolute bottom-0 left-2 w-px bg-ember shadow-[0_0_12px_rgba(240,40,60,0.8)] transition-[height] duration-700 ease-spring"
                style={{ height: `${((active + 0.5) / n) * 100}%` }}
              />
              <ol className="flex flex-col-reverse gap-2">
                {LAYERS.map((l, i) => (
                  <li key={l.group}>
                    <button
                      type="button"
                      onClick={() => jump(i)}
                      aria-current={active === i ? "step" : undefined}
                      className={cn(
                        "group relative flex h-14 w-full items-center justify-between rounded-[10px] border px-5 text-left transition-[background-color,border-color,transform] duration-500 ease-spring",
                        active === i
                          ? "translate-x-2 border-ember bg-[linear-gradient(90deg,rgba(240,40,60,0.22),rgba(240,40,60,0.04))]"
                          : i < active
                            ? "border-ember-line bg-[#120608]"
                            : "border-hairline bg-core hover:border-hairline-strong",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "absolute top-1/2 -left-[1.69rem] size-2.5 -translate-y-1/2 rounded-full border transition-colors duration-500",
                          i <= active ? "border-ember bg-ember" : "border-hairline-strong bg-obsidian",
                        )}
                      />
                      <span
                        className={cn(
                          "font-headline text-[17px] font-semibold tracking-[-0.01em] transition-colors",
                          active === i ? "text-ink" : "text-ink-muted group-hover:text-ink",
                        )}
                      >
                        {l.group}
                      </span>
                      <span className={cn("font-mono text-[12px] transition-colors", active === i ? "text-ember-text" : "text-ink-faint")}>
                        {l.short}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <p className="mt-5 pl-8 font-mono text-[12px] text-ink-faint">
              Layer {active + 1} of {n} · {LAYERS[active].where}
            </p>
          </div>
        </div>

        {/* the layers, read from the metal up */}
        <div className="col-span-7">
          {LAYERS.map((l, i) => (
            <section
              key={l.group}
              data-layer
              className={cn(
                "border-t border-hairline py-12 transition-opacity duration-500 first:border-t-0 first:pt-0",
                active === i ? "opacity-100" : "opacity-40",
              )}
            >
              <LayerBody layer={l} index={i} lit={active === i} />
            </section>
          ))}
        </div>
      </div>

      {/* phones and tablets */}
      <div className="divide-y divide-hairline border-y border-hairline lg:hidden">
        {LAYERS.map((l, i) => (
          <details key={l.group} open={i === 0} className="group py-1">
            <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-headline text-[20px] leading-tight font-semibold text-ink group-open:text-ember-text">
                  {l.group}
                </span>
                <span className="mt-0.5 block font-mono text-[12px] text-ink-faint">{l.where}</span>
              </span>
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full border border-hairline text-ink-muted transition-transform duration-300 group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <div className="pb-6">
              <LayerBody layer={l} index={i} lit={false} compact />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

function LayerBody({ layer, index, lit, compact }: { layer: Layer; index: number; lit: boolean; compact?: boolean }) {
  return (
    <div>
      {!compact ? (
        <>
          <p className="font-mono text-[12px] text-ink-faint">
            <span className={lit ? "text-ember-text" : undefined}>Layer {index + 1}</span> · {layer.where}
          </p>
          <h3 className="mt-2 font-headline text-[clamp(1.6rem,2.4vw,2.2rem)] leading-tight font-bold tracking-[-0.02em] text-ink">
            {layer.group}
          </h3>
        </>
      ) : null}
      <ul className={cn("flex flex-wrap gap-1.5", !compact && "mt-5")}>
        {profile.skills[layer.group].map((s) => (
          <li
            key={s.name}
            className={cn(
              "rounded-md border px-2.5 py-1 font-mono text-[12.5px] transition-colors duration-500",
              lit ? "border-ember-line bg-ember-soft text-ink" : "border-hairline bg-shell text-ink-muted",
            )}
          >
            {s.name}
          </li>
        ))}
      </ul>

      <ul className="mt-6 space-y-2.5">
        {layer.proof.map((p) => (
          <li key={p.at + p.what} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] gap-4 font-body text-[15px] leading-snug">
            <span className="font-semibold text-ink">{p.at}</span>
            <span className="text-ink-muted">{p.what}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

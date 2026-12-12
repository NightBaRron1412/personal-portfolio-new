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
      {
        at: "Huawei Cloud",
        what: "High-availability cloud systems and virtualized network functions",
      },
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
    ({ reduced }) => {
      // each breakpoint tracks its own copy of the layers (the other is display: none)
      const mm = gsap.matchMedia();
      const track = (selector: string, line: string) => () => {
        const blocks = gsap.utils.toArray<HTMLElement>(selector, root.current);
        const triggers = blocks.map((b, i) =>
          ScrollTrigger.create({
            trigger: b,
            start: `top ${line}`,
            end: `bottom ${line}`,
            onToggle: (self) => {
              if (self.isActive) setActive(i);
            },
          })
        );
        return () => triggers.forEach((t) => t.kill());
      };
      mm.add("(min-width: 1024px)", track("[data-layer]", "55%"));
      mm.add("(max-width: 1023px)", track("[data-layer-m]", "60%"));
      // Phones: each layer is a shot. Its giant numeral drifts behind it, the
      // title rises out of a mask, the tools snap in and the proof slides home,
      // all tied to the scroll so the finger directs the cut.
      if (!reduced) {
        mm.add("(max-width: 1023px)", () => {
          const shots = gsap.utils.toArray<HTMLElement>("[data-layer-m]", root.current);
          const tweens = shots.flatMap((shot) => {
            const q = gsap.utils.selector(shot);
            const enter = gsap
              .timeline({
                defaults: { ease: "power2.out" },
                scrollTrigger: { trigger: shot, start: "top 92%", end: "top 40%", scrub: 0.4 },
              })
              .from(q("[data-head]"), { yPercent: 110, duration: 0.5 }, 0)
              .from(q("[data-kicker]"), { autoAlpha: 0, x: -16, duration: 0.4 }, 0)
              .from(
                q("[data-chip]"),
                { autoAlpha: 0, y: 14, scale: 0.86, stagger: 0.03, duration: 0.35 },
                0.15
              )
              .from(
                q("[data-proof]"),
                { autoAlpha: 0, x: -24, stagger: 0.08, duration: 0.4 },
                0.35
              );
            const ghost = gsap.fromTo(
              q("[data-ghost]"),
              { yPercent: 40 },
              {
                yPercent: -40,
                ease: "none",
                scrollTrigger: {
                  trigger: shot,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: true,
                },
              }
            );
            return [enter, ghost];
          });
          // a crimson signal runs down the left edge through every layer
          const trace = root.current?.querySelector<HTMLElement>("[data-trace]");
          const fill = gsap.fromTo(
            trace?.querySelector("[data-trace-fill]") ?? [],
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: "none",
              scrollTrigger: {
                trigger: trace,
                start: "top 60%",
                end: "bottom 60%",
                scrub: true,
              },
            }
          );
          return () => {
            tweens.forEach((t) => {
              t.scrollTrigger?.kill();
              t.kill();
            });
            fill.scrollTrigger?.kill();
            fill.kill();
          };
        });
      }
      return () => mm.revert();
    },
    { scope: root }
  );

  const jump = (i: number, selector = "[data-layer]") => {
    const b = root.current?.querySelectorAll<HTMLElement>(selector)[i];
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
            <div className="relative">
              {/* the signal: a trace with a crimson fill climbing to the active layer's pad */}
              <span aria-hidden className="absolute top-0 bottom-0 left-[52px] w-px bg-hairline" />
              <span
                aria-hidden
                className="absolute bottom-0 left-[52px] w-px bg-ember shadow-[0_0_12px_rgba(240,40,60,0.8)] transition-[height] duration-700 ease-spring"
                style={{ height: `calc(${active} * 4rem + 1.75rem)` }}
              />
              <ol className="flex flex-col-reverse gap-2">
                {LAYERS.map((l, i) => {
                  const on = active === i;
                  const passed = i < active;
                  return (
                    <li key={l.group} className="relative pl-[76px]">
                      <span
                        aria-hidden
                        className={cn(
                          "absolute top-1/2 left-0 -translate-y-1/2 font-mono text-[11px] tracking-[0.08em] transition-colors duration-500",
                          on ? "text-ember-text" : passed ? "text-ink-muted" : "text-ink-faint"
                        )}
                      >
                        L{i + 1}
                      </span>
                      {/* the trace from the rail into the layer */}
                      <span
                        aria-hidden
                        className={cn(
                          "absolute top-1/2 left-[53px] h-px transition-[width,background-color] duration-500 ease-spring",
                          on
                            ? "w-[31px] bg-ember"
                            : passed
                              ? "w-[23px] bg-ember-line"
                              : "w-[23px] bg-hairline"
                        )}
                      />
                      {/* the via: a square pad sitting on the rail */}
                      <span
                        aria-hidden
                        className={cn(
                          "absolute top-1/2 left-[52.5px] -translate-x-1/2 -translate-y-1/2 rounded-[2px] border transition-all duration-500 ease-spring",
                          on
                            ? "size-3.5 border-ember bg-ember shadow-[0_0_0_4px_rgba(240,40,60,0.18),0_0_14px_rgba(240,40,60,0.7)]"
                            : passed
                              ? "size-2.5 border-ember bg-ember/80"
                              : "size-2.5 border-hairline-strong bg-obsidian"
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => jump(i)}
                        aria-current={on ? "step" : undefined}
                        className={cn(
                          "group relative flex h-14 w-full items-center justify-between rounded-[10px] border px-5 text-left transition-[background-color,border-color,transform] duration-500 ease-spring",
                          on
                            ? "translate-x-2 border-ember bg-[linear-gradient(90deg,rgba(240,40,60,0.22),rgba(240,40,60,0.04))]"
                            : passed
                              ? "border-ember-line bg-[#120608]"
                              : "border-hairline bg-core hover:border-hairline-strong"
                        )}
                      >
                        <span
                          className={cn(
                            "font-headline text-[17px] font-semibold tracking-[-0.01em] transition-colors",
                            on ? "text-ink" : "text-ink-muted group-hover:text-ink"
                          )}
                        >
                          {l.group}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[12px] transition-colors",
                            on ? "text-ember-text" : "text-ink-faint"
                          )}
                        >
                          {l.short}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
            <p className="mt-5 pl-[76px] font-mono text-[12px] text-ink-faint">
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
                active === i ? "opacity-100" : "opacity-40"
              )}
            >
              <LayerBody layer={l} index={i} lit={active === i} />
            </section>
          ))}
        </div>
      </div>

      {/* phones and tablets: a sticky trace across the top lights up layer by layer */}
      <div className="lg:hidden">
        <div className="sticky top-0 z-20 -mx-4 border-b border-hairline bg-obsidian px-4 pt-[92px] pb-3 sm:-mx-6 sm:px-6">
          <div className="relative px-1.5">
            <span aria-hidden className="absolute top-[7px] right-1.5 left-1.5 h-px bg-hairline" />
            <span
              aria-hidden
              className="absolute top-[7px] left-1.5 h-px bg-ember shadow-[0_0_10px_rgba(240,40,60,0.8)] transition-[width] duration-700 ease-spring"
              style={{ width: `calc((100% - 0.75rem) * ${active / (n - 1)})` }}
            />
            <ol className="relative flex justify-between">
              {LAYERS.map((l, i) => (
                <li key={l.group} className="flex w-0 flex-col items-center">
                  <button
                    type="button"
                    onClick={() => jump(i, "[data-layer-m]")}
                    aria-label={l.group}
                    aria-current={active === i ? "step" : undefined}
                    className="grid size-11 -translate-y-[15px] place-items-center"
                  >
                    <span
                      className={cn(
                        "rounded-[2px] border transition-all duration-500 ease-spring",
                        active === i
                          ? "size-3.5 border-ember bg-ember shadow-[0_0_0_4px_rgba(240,40,60,0.18),0_0_14px_rgba(240,40,60,0.7)]"
                          : i < active
                            ? "size-2.5 border-ember bg-ember/80"
                            : "size-2.5 border-hairline-strong bg-obsidian"
                      )}
                    />
                  </button>
                  <span
                    className={cn(
                      "-mt-4 font-mono text-[10.5px] transition-colors",
                      active === i ? "text-ember-text" : "text-ink-faint"
                    )}
                  >
                    L{i + 1}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-1.5 truncate font-mono text-[11.5px] text-ink-muted">
            <span className="text-ink">{LAYERS[active].group}</span> · {LAYERS[active].where}
          </p>
        </div>
        <div data-trace className="relative pl-5">
          <span aria-hidden className="absolute top-0 bottom-0 left-0 w-px bg-hairline" />
          <span
            aria-hidden
            data-trace-fill
            className="absolute top-0 bottom-0 left-0 w-px origin-top bg-ember shadow-[0_0_10px_rgba(240,40,60,0.8)]"
          />
          {LAYERS.map((l, i) => (
            <section
              key={l.group}
              data-layer-m
              className={cn(
                "relative overflow-hidden border-t border-hairline py-10 transition-opacity duration-500 first:border-t-0",
                active === i ? "opacity-100" : "opacity-45"
              )}
            >
              <span
                aria-hidden
                data-ghost
                className="pointer-events-none absolute -top-2 right-0 font-headline text-[9rem] leading-none font-extrabold tracking-[-0.06em] text-transparent [-webkit-text-stroke:1px_rgba(240,40,60,0.28)]"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span
                aria-hidden
                className={cn(
                  "absolute top-11 -left-5 size-2 -translate-x-1/2 rounded-[1px] transition-colors duration-500",
                  active >= i
                    ? "bg-ember shadow-[0_0_10px_rgba(240,40,60,0.9)]"
                    : "bg-hairline-strong"
                )}
              />
              <div className="relative">
                <LayerBody layer={l} index={i} lit={active === i} />
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function LayerBody({
  layer,
  index,
  lit,
  compact,
}: {
  layer: Layer;
  index: number;
  lit: boolean;
  compact?: boolean;
}) {
  return (
    <div>
      {!compact ? (
        <>
          <p data-kicker className="font-mono text-[12px] text-ink-faint">
            <span className={lit ? "text-ember-text" : undefined}>Layer {index + 1}</span> ·{" "}
            {layer.where}
          </p>
          <h3 className="mt-2 overflow-hidden font-headline text-[clamp(1.6rem,2.4vw,2.2rem)] leading-tight font-bold tracking-[-0.02em] text-ink">
            <span data-head className="block">
              {layer.group}
            </span>
          </h3>
        </>
      ) : null}
      <ul className={cn("flex flex-wrap gap-1.5", !compact && "mt-5")}>
        {profile.skills[layer.group].map((s) => (
          <li
            key={s.name}
            data-chip
            className={cn(
              "rounded-md border px-2.5 py-1 font-mono text-[12.5px] transition-colors duration-500",
              lit
                ? "border-ember-line bg-ember-soft text-ink"
                : "border-hairline bg-shell text-ink-muted"
            )}
          >
            {s.name}
          </li>
        ))}
      </ul>

      <ul className="mt-6 space-y-2.5">
        {layer.proof.map((p) => (
          <li
            key={p.at + p.what}
            data-proof
            className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] gap-4 font-body text-[15px] leading-snug"
          >
            <span className="font-semibold text-ink">{p.at}</span>
            <span className="text-ink-muted">{p.what}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

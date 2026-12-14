"use client";

import { useRef } from "react";

import { profile } from "@/data/profile";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";
import { ScanPortrait } from "./scan-portrait";

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The intro line as words. `tag` words are mono eyebrows, `hot` words light up in ember. */
type Word = { t: string; tag?: boolean; hot?: boolean };
const W = (s: string, hot: string[] = []): Word[] =>
  s.split(" ").map((t) => ({ t, hot: hot.includes(t) }));
const INTRO: Word[] = [
  { t: "Today", tag: true },
  ...W("Linux GPU drivers for ROCm at AMD.", ["ROCm", "AMD."]),
  { t: "Before", tag: true },
  ...W(
    "deterministic solvers at Huawei, LLM research at Queen's, and years of embedded work in cars and robots.",
    ["Huawei,", "Queen's,", "cars", "robots."]
  ),
];
const INTRO_TEXT =
  "Today: Linux GPU drivers for ROCm at AMD. Before: deterministic solvers at Huawei, LLM research at Queen's, and years of embedded work in cars and robots.";

type Fact = {
  id: string;
  value: number;
  decimals?: number;
  suffix?: string;
  label: string;
  note: string;
};

const FACTS: Fact[] = [
  {
    id: "01",
    value: 1,
    suffix: "st",
    label: "Huawei ICT Competition",
    note: "Global final, Cloud Track · Shenzhen 2024",
  },
  { id: "02", value: 4.3, decimals: 1, label: "MASc GPA, out of 4.3", note: "Queen's University" },
  { id: "03", value: 4000, suffix: "+", label: "People reached", note: "Talks, workshops and communities" },
  {
    id: "04",
    value: profile.experience.length,
    label: "Roles",
    note: "Systems, HPC, ML and embedded",
  },
];

const fmt = (f: Fact, x: number) =>
  `${(f.decimals ? x.toFixed(f.decimals) : Math.round(x).toLocaleString("en-US"))}${f.suffix ?? ""}`;

/**
 * About, as a short scene. The intro line lights up word by word as it scrolls
 * through (the places and the stack burn ember), the portrait resolves out of
 * its depth scan, then on wide screens the facts pin under a scan beam that
 * sweeps the readout left to right: each cell's ruler fills, its number runs up
 * as the beam crosses it, and its label prints. Phones get the same reveal per
 * cell without the pin. The server renders the final values, so no-JS, reduced
 * motion and screen readers get the plain facts.
 */
export function ApAbout() {
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;

      // 1. The intro line: dim words light up as the line scrolls through the reading zone.
      const line = el.querySelector<HTMLElement>("[data-intro]")!;
      const words = [...line.querySelectorAll<HTMLElement>("[data-w]")];
      const n = words.length;
      const lightWords = (p: number) => {
        words.forEach((w, i) => {
          const k = ss(i / n - 0.04, i / n + 0.1, p * 1.12);
          w.style.opacity = String(0.16 + 0.84 * k);
          w.style.filter = k < 0.98 ? `blur(${((1 - k) * 3).toFixed(2)}px)` : "";
          w.toggleAttribute("data-lit", k > 0.65);
        });
      };
      line.setAttribute("data-armed", "");
      lightWords(0);
      const introST = ScrollTrigger.create({
        trigger: line,
        start: "top 95%",
        end: "bottom 72%",
        scrub: true,
        onUpdate: (st) => lightWords(st.progress),
        onRefresh: (st) => lightWords(st.progress),
      });

      // 2. The readout.
      const scene = el.querySelector<HTMLElement>("[data-scene]")!;
      const beam = el.querySelector<HTMLElement>("[data-beam]")!;
      const cells = [...el.querySelectorAll<HTMLElement>("[data-fact]")].map((c, i) => ({
        f: FACTS[i]!,
        num: c.querySelector<HTMLElement>("[data-num]")!,
        ghost: c.querySelector<HTMLElement>("[data-ghost]")!,
        rule: c.querySelector<HTMLElement>("[data-rule]")!,
        print: c.querySelector<HTMLElement>("[data-print]")!,
        tick: c.querySelector<HTMLElement>("[data-tick]")!,
      }));

      const paint = (k: number[], beamX: number | null) => {
        cells.forEach((c, i) => {
          const t = k[i]!;
          const eased = 1 - Math.pow(1 - t, 3);
          c.num.textContent = fmt(c.f, c.f.value * eased);
          c.num.style.opacity = String(0.25 + 0.75 * ss(0, 0.25, t));
          c.num.style.textShadow =
            t > 0.02 && t < 0.98 ? "0 0 28px var(--ap-ember)" : "";
          c.ghost.style.transform = `translate3d(${(1 - t) * 6}%, ${(0.5 - t) * 18}%, 0)`;
          c.ghost.style.opacity = String(0.85 * ss(0.1, 0.9, t));
          c.rule.style.transform = `scaleX(${t})`;
          c.print.style.clipPath = t >= 1 ? "" : `inset(0 ${((1 - ss(0.35, 1, t)) * 100).toFixed(1)}% 0 0)`;
          c.tick.style.opacity = t > 0.98 ? "1" : "0.25";
        });
        if (beamX === null) {
          beam.style.opacity = "0";
        } else {
          beam.style.left = `${(beamX * 100).toFixed(2)}%`;
          beam.style.opacity = String(ss(0, 0.04, beamX) * (1 - ss(0.96, 1, beamX)));
        }
      };

      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        // wide: the readout pins (sticky stage inside a taller track) and the beam is scrubbed across it
        const run = (p: number) => {
          const x = ss(0.06, 0.88, p);
          paint(
            cells.map((_, i) => ss(i / 4 - 0.02, (i + 1) / 4 - 0.04, x)),
            x
          );
        };
        run(0);
        const st = ScrollTrigger.create({
          trigger: scene,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          onUpdate: (s) => run(s.progress),
          onRefresh: (s) => run(s.progress),
        });
        return () => st.kill();
      });
      mm.add("(max-width: 1023px)", () => {
        // narrow: no pin; each cell runs as the grid scrolls through the screen
        const run = (p: number) =>
          paint(
            cells.map((_, i) => ss(0.08 + i * 0.12, 0.5 + i * 0.12, p)),
            null
          );
        run(0);
        const st = ScrollTrigger.create({
          trigger: scene,
          start: "top 92%",
          end: "bottom 40%",
          scrub: true,
          onUpdate: (s) => run(s.progress),
          onRefresh: (s) => run(s.progress),
        });
        return () => st.kill();
      });

      return () => {
        introST.kill();
        line.removeAttribute("data-armed");
        mm.revert();
        words.forEach((w) => {
          w.style.opacity = "";
          w.style.filter = "";
          w.removeAttribute("data-lit");
        });
        paint(cells.map(() => 1), null);
        cells.forEach((c) => {
          c.num.style.textShadow = "";
          c.ghost.style.transform = "";
          c.print.style.clipPath = "";
        });
      };
    },
    { scope: root }
  );

  return (
    <div ref={root} className="space-y-16 sm:space-y-24 lg:space-y-10">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7 lg:self-center">
          <p
            data-intro
            aria-label={INTRO_TEXT}
            className="ap-about-intro max-w-[30ch] font-headline text-[clamp(1.55rem,2.7vw,2.55rem)] leading-[1.22] font-semibold tracking-[-0.02em] text-ink"
          >
            {INTRO.map((w, i) => (
              <span key={i} aria-hidden>
                {i > 0 ? " " : null}
                {w.tag ? (
                  <span
                    data-w
                    className="mr-1 inline-block -translate-y-[0.35em] align-baseline font-mono text-[0.38em] font-normal tracking-[0.18em] text-ember-text uppercase"
                  >
                    {w.t}
                  </span>
                ) : (
                  <span data-w data-hot={w.hot || undefined} className="ap-about-word">
                    {w.t}
                  </span>
                )}
              </span>
            ))}
          </p>
        </div>

        <figure className="order-first lg:order-none lg:col-span-5">
          <div className="rounded-bezel border border-hairline bg-shell p-1.5">
            <ScanPortrait
              src="/images/portrait-scan.webp"
              depth="/images/portrait-depth.png"
              poster="/images/portrait-scan-bw.webp"
              alt={`Portrait of ${profile.name}`}
              className="aspect-[3/4] w-full rounded-core"
            />
          </div>
          <figcaption className="mt-4 flex items-baseline justify-between gap-4 font-mono text-[12px] text-ink-faint">
            <span>Depth from one photo</span>
            <span>
              Toronto <span className="text-ink-faint/70">· 43.65° N 79.38° W</span>
            </span>
          </figcaption>
        </figure>
      </div>

      {/* the readout: a tall track on wide screens so the stage can hold while the beam sweeps */}
      <div data-scene className="relative lg:h-[175vh]">
        <div className="lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:justify-center">
          <div className="mb-5 flex items-center gap-3 font-mono text-[11px] tracking-[0.18em] text-ink-faint uppercase">
            <span className="size-1.5 rounded-full bg-ember shadow-[0_0_10px_var(--ap-ember)]" />
            <span>Readout</span>
            <span className="h-px flex-1 bg-hairline" />
            <span className="hidden sm:inline">four numbers, one career</span>
          </div>

          <div className="relative overflow-hidden rounded-bezel border border-hairline bg-shell/60">
            {/* scan beam (wide screens) */}
            <div
              data-beam
              aria-hidden
              className="pointer-events-none absolute inset-y-0 z-10 hidden w-px bg-ember opacity-0 shadow-[0_0_24px_4px_var(--ap-ember)] lg:block"
            >
              <span className="absolute inset-y-0 -left-24 w-24 bg-linear-to-r from-transparent to-[color-mix(in_oklab,var(--ap-ember)_14%,transparent)]" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4">
              {FACTS.map((f) => (
                <div
                  key={f.id}
                  data-fact
                  className="relative min-h-[190px] overflow-hidden border-hairline p-5 odd:border-r [&:nth-child(-n+2)]:border-b sm:min-h-[230px] sm:p-7 lg:min-h-[300px] lg:border-r lg:border-b-0 lg:last:border-r-0"
                >
                  {/* ruler: ticks across the top, an ember fill that runs with the beam */}
                  <div aria-hidden className="absolute inset-x-0 top-0 h-3">
                    <div className="ap-about-ticks absolute inset-0 opacity-50" />
                    <div
                      data-rule
                      className="absolute inset-x-0 top-0 h-[2px] origin-left bg-ember shadow-[0_0_12px_var(--ap-ember)]"
                    />
                  </div>
                  {/* ghost numeral: a giant outline of the value behind the cell */}
                  <span
                    data-ghost
                    aria-hidden
                    className="ap-about-ghost pointer-events-none absolute -right-3 -bottom-6 font-headline text-[clamp(6rem,13vw,11rem)] leading-none font-bold tracking-[-0.05em] select-none"
                  >
                    {fmt(f, f.value)}
                  </span>

                  <div className="relative flex h-full flex-col justify-between gap-6">
                    <span className="flex items-center justify-between font-mono text-[10.5px] tracking-[0.18em] text-ink-faint uppercase">
                      <span>R-{f.id}</span>
                      <span data-tick className="size-1.5 rounded-full bg-ember-text" />
                    </span>
                    <div>
                      <p className="sr-only">{fmt(f, f.value)}</p>
                      <p
                        data-num
                        aria-hidden
                        className="font-headline text-[clamp(2.3rem,4.1vw,3.7rem)] leading-none font-bold tracking-[-0.03em] text-ember-text tabular-nums"
                      >
                        {fmt(f, f.value)}
                      </p>
                      <div data-print>
                        <p className="mt-3 font-body text-[15px] font-semibold text-ink">{f.label}</p>
                        <p className="mt-1 font-body text-[13px] leading-snug text-ink-faint">
                          {f.note}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

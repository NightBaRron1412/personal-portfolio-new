"use client";

import { useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { useMotionGSAP } from "../ds/use-motion";
import { storyEnd } from "./seams";

export type DieLayer = {
  group: string;
  short: string;
  where: string;
  tools: string[];
  proof: { at: string; what: string }[];
};

// one die pattern per layer, drawn in a 100x100 box; "f" marks filled shapes
const PATTERNS: (() => string)[] = [
  // metal: solder bumps
  () => {
    let s = "";
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++)
        s += `<circle class="${(x + y) % 3 ? "" : "f"}" cx="${8 + x * 12}" cy="${8 + y * 12}" r="3.2"/>`;
    return s;
  },
  // wire: a bus with taps
  () => {
    let s = "";
    for (let i = 0; i < 11; i++) s += `<path d="M4 ${6 + i * 8.8} H96"/>`;
    for (let i = 0; i < 7; i++)
      s += `<rect class="f" x="${10 + i * 13}" y="${10 + ((i * 37) % 80)}" width="4" height="4"/>`;
    return s;
  },
  // source: lines of code
  () => {
    let s = "";
    let y = 8;
    [52, 70, 38, 61, 44, 80, 30, 66, 48, 58].forEach((l, i) => {
      const x = 6 + (i % 3) * 6;
      s += `<path d="M${x} ${y} H${x + l}"/>`;
      y += 9;
    });
    return s;
  },
  // probe: pads and a crosshair
  () => {
    let s = `<rect x="22" y="22" width="56" height="56"/><path d="M50 30 V70 M30 50 H70"/><circle cx="50" cy="50" r="9"/>`;
    for (let i = 0; i < 9; i++)
      s += `<rect class="f" x="${6 + i * 10}" y="6" width="5" height="6"/><rect class="f" x="${6 + i * 10}" y="88" width="5" height="6"/>`;
    return s;
  },
  // cores: a grid of compute units
  () => {
    let s = "";
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 3; x++) {
        const X = 6 + x * 31;
        const Y = 6 + y * 31;
        s += `<rect x="${X}" y="${Y}" width="26" height="26"/><path d="M${X + 6} ${Y + 9} H${X + 20} M${X + 6} ${Y + 14} H${X + 20} M${X + 6} ${Y + 19} H${X + 16}"/>`;
      }
    return s;
  },
  // fleet: linked nodes
  () => {
    const n = [
      [15, 20],
      [50, 12],
      [85, 22],
      [28, 52],
      [70, 48],
      [14, 84],
      [50, 80],
      [86, 84],
    ];
    const links = [
      [0, 1],
      [1, 2],
      [0, 3],
      [1, 4],
      [2, 4],
      [3, 4],
      [3, 5],
      [4, 6],
      [4, 7],
      [5, 6],
      [6, 7],
    ];
    let s = "";
    links.forEach(([a, b]) => (s += `<path d="M${n[a][0]} ${n[a][1]} L${n[b][0]} ${n[b][1]}"/>`));
    n.forEach(
      ([x, y]) => (s += `<rect class="f" x="${x - 4}" y="${y - 4}" width="8" height="8"/>`)
    );
    return s;
  },
  // model: a small neural net
  () => {
    const cols: [number, number[]][] = [
      [18, [20, 40, 60, 80]],
      [50, [14, 32, 50, 68, 86]],
      [82, [30, 50, 70]],
    ];
    let s = "";
    for (let i = 0; i < 2; i++)
      cols[i][1].forEach((y1) =>
        cols[i + 1][1].forEach(
          (y2) => (s += `<path d="M${cols[i][0]} ${y1} L${cols[i + 1][0]} ${y2}"/>`)
        )
      );
    cols.forEach(([x, ys]) =>
      ys.forEach((y) => (s += `<circle class="f" cx="${x}" cy="${y}" r="3.6"/>`))
    );
    return s;
  },
];

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Capabilities on phones: the seven layers as silicon dies. The section pins
 * while the dies drop into a stack, then each one lifts in turn, lights up
 * under a scan sweep and wires itself to the base with through-silicon vias,
 * while its tools and proof develop below. Everything is scrubbed by the
 * scroll, so it plays at the reader's pace and cannot be skipped.
 */
export function DieStack({ layers }: { layers: DieLayer[] }) {
  const root = useRef<HTMLDivElement>(null);
  const n = layers.length;

  useMotionGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const stack = q("[data-stack]")[0] as HTMLElement;
      const plates = q("[data-plate]") as HTMLElement[];
      const clips = plates.map((p) => p.querySelector<SVGRectElement>("clipPath rect"));
      const sweeps = plates.map((p) => p.querySelector<HTMLElement>("[data-sweep]"));
      const tsvs = q("[data-tsv]") as HTMLElement[];
      const rungs = q("[data-rung]") as HTMLElement[];
      const panels = q("[data-panel]") as HTMLElement[];
      const hud = q("[data-hud]")[0] as HTMLElement;
      const lead = q("[data-lead]")[0] as HTMLElement;
      const finale = q("[data-final]")[0] as HTMLElement;
      let last = -2;
      let px = plates[0]?.offsetWidth || 180;

      // the stack assembles while the section scrolls into view, so the stage
      // is never an empty frame when it pins
      let pre = 0;
      let lastP = 0;
      const run = (p: number) => {
        lastP = p;
        const intro = Math.max(ss(0, 1, pre), ss(0, 0.1, p));
        const outro = ss(0.93, 1, p);
        const seg = cl(p / 0.93, 0, 0.9999) * n;
        const k = Math.floor(seg);
        const t = seg - k;
        const gap = px * (0.05 + 0.1 * ss(0.6, 1, intro) - 0.08 * outro);
        stack.style.transform = `rotateX(${57 - 6 * outro}deg) rotateZ(${-40 + p * 22}deg)`;
        let activeZ = 0;
        plates.forEach((pl, i) => {
          // assembly: each die drops into place in turn
          const drop = 1 - ss(i * 0.08, i * 0.08 + 0.4, intro);
          let z = i * gap + drop * (150 + i * 18);
          let op = 1 - drop;
          const lift = i === k ? ss(0, 0.2, t) * (1 - ss(0.86, 1, t)) * (1 - outro) : 0;
          z += lift * px * (0.3 - k * 0.03);
          // the dies above the one being read dim and part, easing in after the
          // stack has assembled (a hard switch here made the stack jump)
          if (i > k) {
            const part = ss(0.55, 0.95, pre) * (1 - outro);
            op *= 1 - 0.86 * part;
            z += px * 0.12 * part;
          }
          if (i === k) activeZ = z;
          pl.style.transform = `translateZ(${z.toFixed(1)}px)`;
          pl.style.opacity = op.toFixed(3);
          pl.dataset.state =
            (i === k && intro >= 1 && outro < 0.5) || outro > 0.6 ? "on" : i < k ? "done" : "";
          // the die lights up under a scan sweep
          const sw = i < k || outro > 0.6 ? 1 : i === k ? ss(0.06, 0.55, t) : 0;
          clips[i]?.setAttribute("width", (sw * 100).toFixed(1));
          const sweep = sweeps[i];
          if (sweep) {
            sweep.style.left = `${6 + sw * 88}%`;
            sweep.style.opacity = i === k && sw > 0 && sw < 1 ? "1" : "0";
          }
        });
        // through-silicon vias: light pillars from the base up to the lifted die
        tsvs.forEach((v, j) => {
          const x = (j % 2 ? 0.32 : -0.32) * px;
          const y = (j < 2 ? -0.32 : 0.32) * px;
          v.style.height = "120px";
          v.style.transform = `translate3d(${x}px,${y}px,0) rotateX(90deg) scaleY(${Math.max(0, activeZ) / 120})`;
          v.style.opacity = intro >= 1 && outro < 0.5 && k > 0 ? "0.85" : "0";
        });
        rungs.forEach((r, j) => {
          const i = n - 1 - j;
          r.dataset.state = i === k && outro < 0.6 ? "on" : i < k || outro >= 0.6 ? "done" : "";
        });
        // the panel for the lifted die develops with the same scroll
        panels.forEach((panel, i) => {
          const live = i === k;
          panel.style.visibility = live ? "visible" : "hidden";
          panel.setAttribute("aria-hidden", live ? "false" : "true");
          if (!live) return;
          // L1 is already developed when the pin starts, so the stage opens full
          const local = Math.max(intro >= 1 ? t : 0, k === 0 ? 0.62 * ss(0.4, 1, pre) : 0);
          panel.style.opacity = (1 - ss(0.9, 0.94, p)).toFixed(3);
          gsap.set(panel.querySelector("[data-head]"), {
            yPercent: 110 * (1 - ss(0.02, 0.16, local)),
          });
          gsap.set(panel.querySelector("[data-kicker]"), { autoAlpha: ss(0, 0.1, local) });
          panel.querySelectorAll<HTMLElement>("[data-chip]").forEach((c, j) => {
            const a = ss(0.14 + j * 0.03, 0.24 + j * 0.03, local);
            c.style.opacity = a.toFixed(3);
            c.style.transform = `translateY(${(1 - a) * 10}px) scale(${0.9 + 0.1 * a})`;
          });
          panel.querySelectorAll<HTMLElement>("[data-proof]").forEach((c, j) => {
            const a = ss(0.4 + j * 0.08, 0.52 + j * 0.08, local);
            c.style.opacity = a.toFixed(3);
            c.style.transform = `translateX(${(1 - a) * -14}px)`;
          });
        });
        lead.style.opacity = intro >= 1 ? String(1 - outro) : "0";
        finale.style.opacity = outro.toFixed(3);
        finale.style.transform = `translateY(${(1 - outro) * 16}px)`;
        if (k !== last) {
          last = k;
          hud.textContent = `L${k + 1} / ${pad(n)} · ${layers[k].short.toUpperCase()}`;
        }
      };

      run(0);
      const enter = ScrollTrigger.create({
        trigger: el,
        start: "top 85%",
        end: "top top",
        onUpdate: (self) => {
          pre = self.progress;
          run(lastP);
        },
        onRefresh: (self) => {
          px = plates[0]?.offsetWidth || px;
          pre = self.progress;
          run(lastP);
        },
      });
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: storyEnd(el),
        onUpdate: (self) => run(self.progress),
        onRefresh: (self) => run(self.progress),
      });
      return () => {
        enter.kill();
        st.kill();
      };
    },
    { scope: root, dependencies: [n] }
  );

  const jump = (i: number) => {
    const el = root.current;
    if (!el) return;
    // land a third of the way into the layer's stretch of the pin
    const span = el.offsetHeight - window.innerHeight;
    const p = ((i + 0.35) / n) * 0.93;
    const top = el.getBoundingClientRect().top + window.scrollY + span * p;
    window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <div
      ref={root}
      className="relative -mx-4 sm:-mx-6 lg:mx-0"
      style={{ height: `${n * 68 + 80}svh` }}
    >
      <div className="ap-track">
      <div
        data-dive-in
        data-dive-out
        data-portal-sel="[data-plate] .ap-die-face" data-portal-pick="last"
        className="sticky top-0 h-svh overflow-hidden ap-stage-fade"
      >
        <div aria-hidden className="ap-die-sky" />
        <div className="absolute inset-x-4 top-[92px] z-10 flex justify-between font-mono text-[11.5px] text-ink-faint sm:inset-x-6 lg:inset-x-0 lg:top-[120px] lg:text-[12.5px]">
          <span data-hud className="text-ember-text">
            L1 / {pad(n)} · {layers[0].short.toUpperCase()}
          </span>
          <span>silicon to model</span>
        </div>
        <ol className="absolute top-[124px] right-2 z-10 grid sm:right-4 lg:top-1/2 lg:right-0 lg:-translate-y-1/2 lg:gap-1">
          {layers
            .map((l, i) => ({ l, i }))
            .reverse()
            .map(({ l, i }) => (
              <li key={l.group}>
                <button
                  type="button"
                  data-rung
                  onClick={() => jump(i)}
                  aria-label={`Layer ${i + 1}: ${l.group}`}
                  className="ap-die-rung"
                >
                  L{i + 1}
                  <span className="hidden lg:inline"> · {l.short}</span>
                </button>
              </li>
            ))}
        </ol>

        <div aria-hidden className="ap-die-iso">
          <div data-stack className="ap-die-stack">
            {layers.map((l, i) => {
              const art = PATTERNS[i % PATTERNS.length]();
              return (
                <div key={l.group} data-plate className="ap-die-plate">
                  <div className="ap-die-edge ap-die-e1" />
                  <div className="ap-die-edge ap-die-e2" />
                  <div className="ap-die-face">
                    <svg viewBox="0 0 100 100">
                      <g className="dim" dangerouslySetInnerHTML={{ __html: art }} />
                      <g
                        className="hot"
                        clipPath={`url(#ap-die-clip-${i})`}
                        dangerouslySetInnerHTML={{ __html: art }}
                      />
                      <clipPath id={`ap-die-clip-${i}`}>
                        <rect x="0" y="0" height="100" width="0" />
                      </clipPath>
                    </svg>
                    <i data-sweep className="ap-die-sweep" />
                    <span className="ap-die-lbl">
                      L{i + 1} · {l.short.toUpperCase()}
                    </span>
                  </div>
                </div>
              );
            })}
            {[0, 1, 2, 3].map((j) => (
              <i key={j} data-tsv className="ap-die-tsv" />
            ))}
          </div>
        </div>
        <span aria-hidden data-lead className="ap-die-lead" />

        <div className="absolute inset-x-4 top-[60%] z-10 grid sm:inset-x-6 lg:top-1/2 lg:right-[120px] lg:left-[54%] lg:-translate-y-1/2">
          {layers.map((l, i) => (
            <div
              key={l.group}
              data-panel
              aria-hidden={i === 0 ? "false" : "true"}
              className="[grid-area:1/1]"
              style={{ visibility: i === 0 ? "visible" : "hidden" }}
            >
              <p data-kicker className="flex justify-between font-mono text-[12px] text-ink-faint">
                <span>
                  <span className="text-ember-text">Layer {i + 1}</span> · {l.where}
                </span>
                <span>
                  {pad(i + 1)} / {pad(n)}
                </span>
              </p>
              <h3 className="mt-1.5 overflow-hidden font-headline text-[clamp(1.7rem,7.4vw,2.5rem)] lg:mt-3 lg:text-[clamp(2.4rem,3.6vw,3.4rem)] leading-[1.04] font-extrabold tracking-[-0.025em] text-ink [font-stretch:112%]">
                <span data-head className="block">
                  {l.group}
                </span>
              </h3>
              <ul className="mt-3 flex flex-wrap gap-1.5 lg:mt-5">
                {l.tools.map((s) => (
                  <li
                    key={s}
                    data-chip
                    className="rounded-md border border-ember-line bg-ember-soft px-2 py-0.5 font-mono text-[12px] text-ink lg:px-2.5 lg:py-1 lg:text-[13px]"
                  >
                    {s}
                  </li>
                ))}
              </ul>
              <ul className="mt-3 space-y-1.5 lg:mt-6 lg:space-y-2.5">
                {l.proof.map((p, j) => (
                  <li
                    key={p.at + p.what}
                    data-proof
                    className={cn(
                      "grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] gap-3 font-body text-[14px] leading-snug lg:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] lg:gap-4 lg:text-[15.5px]",
                      j < 2 ? "grid" : "hidden lg:grid"
                    )}
                  >
                    <span className="font-semibold text-ink">{p.at}</span>
                    <span className="text-ink-muted">{p.what}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-0 z-10">
          <div
            data-final
            className="absolute inset-x-4 top-[62%] text-center opacity-0 lg:top-1/2 lg:right-[120px] lg:left-[54%] lg:-translate-y-1/2 lg:text-left"
          >
            <p className="font-headline text-[clamp(2rem,9vw,3rem)] lg:text-[clamp(3rem,5vw,4.5rem)] leading-none font-extrabold tracking-[-0.03em] text-ink [font-stretch:112%]">
              Silicon to model.
            </p>
            <p className="mt-3 font-mono text-[12px] text-ink-muted">From GPU drivers to LLMs</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

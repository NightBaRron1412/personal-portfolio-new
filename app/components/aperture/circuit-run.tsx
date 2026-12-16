"use client";

import { memo, useRef, useState } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { profile } from "@/data/profile";
import { Logo } from "../logo";
import { MARKS } from "./marks";
import { useMotionGSAP } from "../ds/use-motion";
import { debugFlag } from "@/lib/debug-flags";

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const pad = (n: number) => String(n).padStart(2, "0");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SHORT: Record<string, string> = {
  "Critlab at Queen's University": "CRITLAB",
  "Queen's University": "QUEEN'S",
  "UCCD Mansoura Engineering": "UCCD",
  "Siemens EDA": "SIEMENS",
};

type ChipMark = { src: string; ar: number; wide: boolean; named?: string };
type Role = (typeof profile.experience)[number] & {
  start: number;
  sh: string;
  since: string;
  mark: ChipMark | null;
};

const markFor = (logo: string): ChipMark | null => {
  const m = MARKS[logo];
  return m ? { ...m, wide: m.ar > 2.2 } : null;
};

/** A company mark etched into the lid: a keyed-out alpha mask lit by the chip's --on. */
function Mark({ m, h }: { m: ChipMark; h: number }) {
  const w = Math.min(m.ar * h, 210);
  return (
    <span className="ap-cr-mk" aria-hidden>
      <span
        style={{
          width: `${w}px`,
          height: `${w / m.ar}px`,
          WebkitMaskImage: `url(${m.src})`,
          maskImage: `url(${m.src})`,
        }}
      />
    </span>
  );
}

/** Roles oldest first, with a sortable start and a short chip label. */
const ROLES: Role[] = profile.experience
  .map((e) => {
    const m = /([A-Z][a-z]{2})[a-z]* (\d{4})/.exec(e.dates);
    const mi = m ? Math.max(0, MONTHS.indexOf(m[1])) : 0;
    const y = m ? Number(m[2]) : 2000;
    return {
      ...e,
      start: y + mi / 12,
      since: `${MONTHS[mi]} ${y}`,
      sh: SHORT[e.company] ?? e.company.split(" ")[0].toUpperCase(),
      mark: markFor(e.logo),
    };
  })
  .sort((a, b) => a.start - b.start);

// board geometry, in board pixels
const N = ROLES.length;
const BW = 900;
const GAP = 460;
const CW = 300;
const CH = 170;
const CHIPS = ROLES.map((_, k) => [k % 2 ? 630 : 270, 340 + k * GAP] as const);
const BH = 340 + (N - 1) * GAP + 420;

// the trace: a chamfered orthogonal route through every chip center
const PTS: [number, number][] = [[CHIPS[0][0], 0]];
CHIPS.forEach(([x, y], k) => {
  PTS.push([x, y]);
  if (k < N - 1) {
    const [x2, y2] = CHIPS[k + 1];
    const ym = (y + y2) / 2;
    const sg = x2 > x ? 1 : -1;
    PTS.push([x, ym - 40], [x + 40 * sg, ym], [x2 - 40 * sg, ym], [x2, ym + 40]);
  }
});
PTS.push([CHIPS[N - 1][0], BH]);
const LEN = [0];
for (let i = 1; i < PTS.length; i++)
  LEN.push(LEN[i - 1] + Math.hypot(PTS[i][0] - PTS[i - 1][0], PTS[i][1] - PTS[i - 1][1]));
const TOT = LEN[LEN.length - 1];
const CHIP_L = CHIPS.map((c) => LEN[PTS.findIndex((q) => q[0] === c[0] && q[1] === c[1])]);
const TRACE = "M" + PTS.map((q) => q.join(" ")).join("L");

function pointAt(d: number): [number, number] {
  let i = 1;
  while (i < LEN.length - 1 && LEN[i] < d) i++;
  const t = cl((d - LEN[i - 1]) / (LEN[i] - LEN[i - 1] || 1));
  return [lerp(PTS[i - 1][0], PTS[i][0], t), lerp(PTS[i - 1][1], PTS[i][1], t)];
}

// deterministic board dressing so server and client markup match
function dressing() {
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const passives = Array.from({ length: 40 }, () => ({
    x: 40 + r() * 820,
    y: 60 + r() * (BH - 120),
    v: r() > 0.5,
  }));
  const vias = Array.from({ length: 220 }, () => ({
    x: 20 + r() * 860,
    y: 20 + r() * (BH - 40),
    r: 2.5 + r() * 2.5,
  }));
  return { passives, vias };
}

/** Pin rects for one chip, numbered from the trace entry outward so they light in a wave. */
function chipPins() {
  const top: number[][] = [];
  const bot: number[][] = [];
  const side: number[][] = [];
  for (let q = 0; q < 14; q++) {
    const px = 40 + q * ((CW - 44) / 13) - 4;
    top.push([px, 0, 8, 18]);
    bot.push([px, CH + 18, 8, 18]);
  }
  for (let q = 0; q < 7; q++) {
    const py = 40 + q * ((CH - 44) / 6) - 4;
    side.push([0, py, 18, 8], [CW + 18, py, 18, 8]);
  }
  top.sort((a, b) => Math.abs(a[0] - CW / 2) - Math.abs(b[0] - CW / 2));
  return [...top, ...side, ...bot];
}
const PINS = chipPins();

const Board = memo(function Board() {
  const { passives, vias } = dressing();
  return (
    <>
      <svg className="ap-cr-svg" width={BW} height={BH} viewBox={`0 0 ${BW} ${BH}`} aria-hidden>
        <defs>
          <linearGradient id="ap-cr-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#140c0e" />
            <stop offset=".5" stopColor="#0c0708" />
            <stop offset="1" stopColor="#120a0c" />
          </linearGradient>
          <pattern
            id="ap-cr-hatch"
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <path d="M0 0v14" stroke="#1a1113" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={BW} height={BH} fill="url(#ap-cr-bg)" />
        <rect
          x="24"
          y="24"
          width={BW - 48}
          height={BH - 48}
          rx="18"
          fill="url(#ap-cr-hatch)"
          opacity=".55"
        />
        <g fill="none" stroke="#170f11" strokeWidth="10">
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M${60 + i * 98} 30V${BH - 30}`} />
          ))}
        </g>
        <g fill="#0c0708" stroke="#3a2a2d" strokeWidth="1.5">
          {vias.map((v, i) => (
            <circle key={i} cx={v.x.toFixed(1)} cy={v.y.toFixed(1)} r={v.r.toFixed(2)} />
          ))}
        </g>
        {passives.map((p, i) => (
          <g
            key={i}
            transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.v ? 0 : 90})`}
          >
            <rect x="-13" y="-6" width="26" height="12" rx="2" fill="#1d1316" />
            <rect x="-13" y="-6" width="6" height="12" fill="#4a3a3d" />
            <rect x="7" y="-6" width="6" height="12" fill="#4a3a3d" />
          </g>
        ))}
        <g fill="#3a2a2d" fontFamily="var(--font-mono), monospace" fontSize="14">
          <text x="40" y="64">
            AS-CAREER REV 2026
          </text>
          <text x={BW - 40} y={BH - 40} textAnchor="end">
            MADE IN EGYPT · RUN IN CANADA
          </text>
        </g>
        {CHIPS.map(([x, y], k) => (
          <g key={k}>
            <rect
              x={x - CW / 2 - 30}
              y={y - CH / 2 - 30}
              width={CW + 60}
              height={CH + 60}
              rx="6"
              fill="none"
              stroke="#3a2a2d"
              strokeDasharray="6 6"
            />
            <text
              x={x - CW / 2 - 30}
              y={y - CH / 2 - 40}
              fill="#4a3a3d"
              fontFamily="var(--font-mono), monospace"
              fontSize="14"
            >
              U{pad(k + 1)}
            </text>
          </g>
        ))}
        <path d={TRACE} fill="none" stroke="#24181b" strokeWidth="12" strokeLinejoin="round" />
        <path d={TRACE} fill="none" stroke="#3a2629" strokeWidth="2" strokeLinejoin="round" />
        <path
          data-glow
          d={TRACE}
          fill="none"
          stroke="#f0283c"
          strokeOpacity=".22"
          strokeWidth="22"
          strokeLinejoin="round"
          strokeDasharray={`0 ${TOT}`}
        />
        <path
          data-core
          d={TRACE}
          fill="none"
          stroke="#f0283c"
          strokeWidth="5"
          strokeLinejoin="round"
          strokeDasharray={`0 ${TOT}`}
        />
        <path
          data-tail
          d={TRACE}
          fill="none"
          stroke="#ffd5da"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`0 ${TOT}`}
        />
        <circle data-h1 r="30" fill="#f0283c" opacity=".22" />
        <circle data-h2 r="9" fill="#fff" />
      </svg>
      {CHIPS.map(([x, y], k) => (
        <div key={k} data-chip className="ap-cr-chip" style={{ left: x - CW / 2, top: y - CH / 2 }}>
          <div className="ap-cr-sh" />
          <div className="ap-cr-gl" />
          <div className="ap-cr-rg" />
          <svg className="ap-cr-pins" width={CW + 36} height={CH + 36}>
            {PINS.map((p, i) => (
              <rect key={i} x={p[0]} y={p[1]} width={p[2]} height={p[3]} rx="1.5" fill="#4a3a3d" />
            ))}
            {PINS.map((p, i) => (
              <rect
                key={`l${i}`}
                x={p[0]}
                y={p[1]}
                width={p[2]}
                height={p[3]}
                rx="1.5"
                fill="#ff5466"
                style={{ opacity: `clamp(0, calc(var(--lp, 0) * ${PINS.length * 1.4} - ${i}), 1)` }}
              />
            ))}
          </svg>
          <div className="ap-cr-face ap-cr-fs" />
          <div className="ap-cr-face ap-cr-fe" />
          <div className="ap-cr-face ap-cr-fw" />
          <div className="ap-cr-lid">
            <u />
            {ROLES[k].mark && (ROLES[k].mark.wide || ROLES[k].mark.named !== undefined) ? (
              // the mark already spells the company: etch it alone, date under it
              <span className="ap-cr-txt ap-cr-txt-c">
                <Mark m={ROLES[k].mark} h={ROLES[k].mark.wide ? 46 : 70} />
                <i>{ROLES[k].since}</i>
              </span>
            ) : (
              <>
                {ROLES[k].mark && <Mark m={ROLES[k].mark} h={70} />}
                <span className="ap-cr-txt">
                  <b>{ROLES[k].sh}</b>
                  <i>{ROLES[k].since}</i>
                </span>
              </>
            )}
            <s />
          </div>
        </div>
      ))}
    </>
  );
});

/**
 * Experience as a circuit board: every role is a chip, oldest first, joined by
 * one trace. The section pins while a signal pulse runs down the trace with
 * the scroll; the camera follows it with a little lag and leans into turns,
 * and each chip powers up (pins light in a wave, lid glows) as the pulse
 * reaches it. Scroll sets the target and a damped loop chases it, so motion
 * stays smooth on any input while remaining fully scroll driven.
 */
export function CircuitRun() {
  const root = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState(-1);

  useMotionGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const stage = el.querySelector<HTMLElement>("[data-stage]")!;
      const bd = el.querySelector<HTMLElement>("[data-board]")!;
      const q = <T extends Element>(s: string) => bd.querySelector<T>(s)!;
      const glow = q<SVGPathElement>("[data-glow]");
      const core = q<SVGPathElement>("[data-core]");
      const tail = q<SVGPathElement>("[data-tail]");
      const h1 = q<SVGCircleElement>("[data-h1]");
      const h2 = q<SVGCircleElement>("[data-h2]");
      const chips = [...bd.querySelectorAll<HTMLElement>("[data-chip]")];
      const svg = bd.querySelector<SVGSVGElement>(".ap-cr-svg")!;
      // The board is 900 x ~5800 and its trace redraws every frame. As one
      // layer under a 3D camera, a phone has to hold all of it at 3x (well
      // over 150 MB), so the SVG only spans a window around the camera, and
      // chips outside it are taken out of the render tree.
      // The window is lopsided on purpose: the board tilts toward the viewer
      // below the camera, and anything that comes near the 1100px perspective
      // distance projects toward infinity. iOS sizes a layer by its projected
      // bounds, so a chip there asks for a giant backing store and the tab is
      // killed. Below the camera the window stops where the board is still
      // at most half way to the eye (and long after the bottom of the screen).
      const ABOVE = 1500;
      const flat2d = debugFlag("board2d");
      let y0 = -1;
      let y1 = -1;
      const windowTo = (cy: number, tilt: number, zoom: number) => {
        const below = Math.min(2400, 550 / Math.max(0.05, Math.sin((tilt * Math.PI) / 180) * zoom));
        const top = Math.max(0, Math.floor((cy - ABOVE) / 300) * 300);
        const bot = Math.min(BH, Math.max(top + 300, Math.floor((cy + below) / 150) * 150));
        if (top === y0 && bot === y1) return;
        y0 = top;
        y1 = bot;
        svg.setAttribute("viewBox", `0 ${top} ${BW} ${bot - top}`);
        svg.setAttribute("height", String(bot - top));
        svg.style.top = `${top}px`;
        chips.forEach((c, k) => {
          const cyk = CHIPS[k][1];
          c.style.display = cyk + CH / 2 > top && cyk + CH / 2 < bot ? "" : "none";
        });
      };
      const st = { d: 0, cx: CHIPS[0][0], cy: 0, bank: 0, z: 0.44, intro: 0, last: 0 };
      let target = 0;
      let introT = 0;
      let raf = 0;
      let lastAct = -2;

      const aim = (p: number) => {
        const u = cl((p - 0.07) / 0.9) * (N - 1);
        const i = Math.min(N - 2, Math.floor(u));
        const e = ss(0.18, 0.92, u - i);
        introT = ss(0, 0.07, p);
        target = lerp(0, lerp(CHIP_L[i], CHIP_L[i + 1], e), introT);
      };

      const frame = (now: number, snap = false) => {
        const dt = Math.min(0.05, (now - (st.last || now)) / 1000);
        st.last = now;
        const k1 = snap ? 1 : 1 - Math.exp(-dt * 7);
        const k2 = snap ? 1 : 1 - Math.exp(-dt * 3.2);
        st.d += (target - st.d) * k1;
        st.intro += (introT - st.intro) * k1;
        const [px, py] = pointAt(st.d);
        const prevX = st.cx;
        st.cx += (px - st.cx) * k2;
        st.cy += (py + 40 - st.cy) * k2;
        const vx = dt ? (st.cx - prevX) / dt : 0;
        st.bank += (cl(-vx / 140, -6, 6) - st.bank) * k2;
        let near = 1e9;
        for (const l of CHIP_L) near = Math.min(near, Math.abs(st.d - l));
        const zt = lerp(0.44, lerp(0.8, 1.02, ss(260, 30, near)), st.intro);
        st.z += (zt - st.z) * k2;
        const W = stage.clientWidth;
        const H = stage.clientHeight;
        const wide = W >= 1024;
        const ox = wide ? W * 0.36 : W / 2;
        const tilt = lerp(24, 52, st.intro);
        const zoom = st.z * (wide ? 1.15 : 1);
        bd.style.transform = flat2d
          ? `translate(${ox}px,${H * 0.4}px) rotate(${(st.bank + ((st.cx - 450) / 450) * -5).toFixed(2)}deg) scale(${(zoom * 0.8).toFixed(4)}) translate(${(-st.cx).toFixed(1)}px,${(-st.cy).toFixed(1)}px)`
          : `translate(${ox}px,${H * 0.4}px) perspective(1100px) rotateX(${tilt}deg) rotateZ(${(st.bank + ((st.cx - 450) / 450) * -5).toFixed(2)}deg) scale(${zoom.toFixed(4)}) translate(${(-st.cx).toFixed(1)}px,${(-st.cy).toFixed(1)}px)`;
        windowTo(st.cy, tilt, zoom);
        const D = st.d;
        glow.setAttribute("stroke-dasharray", `${D} ${TOT}`);
        core.setAttribute("stroke-dasharray", `${D} ${TOT}`);
        const tl = Math.min(140, D);
        tail.setAttribute("stroke-dasharray", `0 ${D - tl} ${tl} ${TOT}`);
        for (const c of [h1, h2]) {
          c.setAttribute("cx", px.toFixed(1));
          c.setAttribute("cy", py.toFixed(1));
        }
        h1.setAttribute("r", (30 + 8 * Math.sin(D / 40)).toFixed(1));
        let a = -1;
        chips.forEach((c, k) => {
          if (D >= CHIP_L[k] - 2) a = k;
          c.style.setProperty("--lp", cl((D - CHIP_L[k] + 95) / 95).toFixed(3));
          c.style.setProperty("--on", cl((D - CHIP_L[k] + 85) / 70).toFixed(3));
          c.style.setProperty("--spec", ((px - CHIPS[k][0]) / 3).toFixed(1) + "%");
        });
        if (a !== lastAct) {
          lastAct = a;
          setAct(a);
        }
        const moving =
          Math.abs(target - st.d) > 0.3 ||
          Math.abs(px - st.cx) > 0.3 ||
          Math.abs(py + 40 - st.cy) > 0.3;
        raf = moving && !snap ? requestAnimationFrame((t) => frame(t)) : 0;
      };

      const kick = () => {
        if (!raf) {
          st.last = performance.now();
          raf = requestAnimationFrame((t) => frame(t));
        }
      };
      const trig = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          aim(self.progress);
          // a nav jump (or a fast fling) lands far down the trace: snap there
          // instead of easing past every chip, so the board is never caught idle
          if (Math.abs(target - st.d) > GAP * 1.5) frame(performance.now(), true);
          else kick();
        },
        onRefresh: (self) => {
          aim(self.progress);
          frame(performance.now(), true);
        },
      });
      aim(trig.progress);
      frame(performance.now(), true);
      return () => {
        trig.kill();
        cancelAnimationFrame(raf);
        svg.setAttribute("viewBox", `0 0 ${BW} ${BH}`);
        svg.setAttribute("height", String(BH));
        svg.style.top = "";
        chips.forEach((c) => (c.style.display = ""));
      };
    },
    { scope: root }
  );

  const r = act >= 0 ? ROLES[act] : null;
  return (
    <div
      ref={root}
      className="relative -mx-4 sm:-mx-6 lg:mx-[calc(50%-50vw)]"
      style={{ height: `${N * 75 + 60}svh` }}
    >
      <ol className="sr-only">
        {ROLES.slice()
          .reverse()
          .map((x) => (
            <li key={x.company + x.role}>
              {x.role}, {x.company}, {x.dates}. {x.summary}
            </li>
          ))}
      </ol>
      <div data-stage aria-hidden className="sticky top-0 h-svh overflow-hidden ap-stage-fade">
        <div className="ap-cr-sky" />
        <div className="absolute inset-0 overflow-hidden">
          <div data-board className="ap-cr-board" style={{ width: BW, height: BH }}>
            <Board />
          </div>
        </div>
        <div className="ap-cr-fog" />
        <div className="absolute inset-x-4 top-[92px] z-10 flex justify-between font-mono text-[11.5px] text-ink-faint sm:inset-x-6 lg:inset-x-10 lg:top-[120px] lg:text-[12.5px]">
          <span>net career · {N} nodes</span>
          <span className="text-ember-text">U{pad(Math.max(0, act + 1))}</span>
        </div>
        <div className="ap-cr-ro">
          {r ? (
            <div key={act} className="ap-cr-ro-in">
              <div className="flex items-center justify-between font-mono text-[11px] text-ink-faint">
                <span>
                  U{pad(act + 1)} · {r.since}
                </span>
                <span className="text-ember-text">{act === N - 1 ? "live" : "powered"}</span>
              </div>
              {r.mark?.named !== undefined ? (
                // the mark spells the name, so it is the heading: never the logo and the word twice
                <h3 className="ap-cr-co mt-2 flex items-center gap-3">
                  <span className="sr-only">{r.company}</span>
                  <span
                    aria-hidden
                    className="ap-cr-ro-mk"
                    style={{
                      height: r.mark.wide ? "34px" : "64px",
                      width: `${Math.min(r.mark.ar * (r.mark.wide ? 34 : 64), 210)}px`,
                      WebkitMaskImage: `url(${r.mark.src})`,
                      maskImage: `url(${r.mark.src})`,
                    }}
                  />
                  {r.mark.named && <span aria-hidden>{r.mark.named}</span>}
                </h3>
              ) : (
                <div className="mt-2 flex items-center gap-3">
                  {r.mark ? (
                    <span
                      aria-hidden
                      className="ap-cr-ro-mk"
                      style={{
                        width: `${Math.min(r.mark.ar * 30, 96)}px`,
                        WebkitMaskImage: `url(${r.mark.src})`,
                        maskImage: `url(${r.mark.src})`,
                      }}
                    />
                  ) : (
                    <Logo src={r.logo} name={r.company} className="h-9 w-9 shrink-0" />
                  )}
                  <h3 className="ap-cr-co">{r.company}</h3>
                </div>
              )}
              <p className="mt-1.5 text-[15px] text-ink">{r.role}</p>
              <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-ink-muted lg:line-clamp-none">
                <span className="font-mono text-[12px] text-ink-faint">{r.dates}</span> ·{" "}
                {r.summary}
              </p>
            </div>
          ) : (
            <div className="ap-cr-ro-in">
              <div className="flex items-center justify-between font-mono text-[11px] text-ink-faint">
                <span>board idle</span>
                <span className="text-ember-text">{N} chips</span>
              </div>
              <h3 className="ap-cr-co mt-2">2021 → now</h3>
              <p className="mt-1.5 text-[15px] text-ink-muted">Scroll to send the signal.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

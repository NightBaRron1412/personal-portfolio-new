"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { useMotionGSAP } from "../ds/use-motion";
import { drawCrow, wingStroke, loadCrowAtlas, type Crow } from "./crow-engine";
import { storyEnd } from "./seams";

type HeatDay = { date: string; count: number; level: number };
type GitHubData = {
  user: { login: string };
  heatmap: HeatDay[];
  stats: { totalCommits: number; activeDays: number; currentStreak: number; repos: number };
};

const LOGIN = "NightBaRron1412";
const MOON_SRC = "/images/blood-moon.webp";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Days into week columns (7 rows), oldest week first. */
function grid(days: HeatDay[]) {
  const cols: HeatDay[][] = [];
  for (let i = 0; i < days.length; i += 7) cols.push(days.slice(i, i + 7));
  return cols;
}

type Scene = { cols: HeatDay[][]; max: number; best: HeatDay | null; empty?: boolean };

let moonImg: HTMLImageElement | null = null;
function loadMoon(done: () => void) {
  if (moonImg?.complete) return done();
  if (!moonImg) {
    moonImg = new Image();
    moonImg.decoding = "async";
    moonImg.src = MOON_SRC;
  }
  moonImg.decode().then(done, () => {});
}

/**
 * Draw the city at scroll progress p: towers rise week by week under the blood
 * moon while the camera swings round; the faces turned to the moon take its
 * light, the busiest days burn at the top, and crows lift off the tallest
 * towers and fly into the moon. Ends on the best day, labelled.
 */
function draw(
  cv: HTMLCanvasElement,
  scene: Scene,
  p: number,
  r: { width: number; height: number }
) {
  if (!r.width || !r.height) return;
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  const w = Math.round(r.width * dpr);
  const h = Math.round(r.height * dpr);
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  const x = cv.getContext("2d");
  if (!x) return;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = r.width;
  const H = r.height;
  x.clearRect(0, 0, W, H);
  const phone = W < 640;

  // the moon, rising behind the city; lit from the upper left, its far side in shadow
  const R = Math.min(W, H) * (phone ? 0.2 : 0.17);
  const mx = W * (phone ? 0.68 : 0.76);
  const my = lerp(H * 0.4, H * 0.19, ss(0, 0.8, p));
  const halo = x.createRadialGradient(mx, my, R * 0.9, mx, my, R * 2.6);
  halo.addColorStop(0, "rgba(240,24,46,0.16)");
  halo.addColorStop(1, "rgba(240,24,46,0)");
  x.fillStyle = halo;
  x.fillRect(0, 0, W, H);
  if (moonImg?.complete && moonImg.naturalWidth) {
    x.save();
    x.beginPath();
    x.arc(mx, my, R, 0, Math.PI * 2);
    x.clip();
    x.drawImage(moonImg, mx - R, my - R, R * 2, R * 2);
    // terminator: a soft shadow over the side turned away from the light
    const term = x.createLinearGradient(mx - R, my - R, mx + R, my + R);
    term.addColorStop(0, "rgba(0,0,0,0)");
    term.addColorStop(0.55, "rgba(0,0,0,0.1)");
    term.addColorStop(1, "rgba(0,0,0,0.78)");
    x.fillStyle = term;
    x.fillRect(mx - R, my - R, R * 2, R * 2);
    // limb darkening
    const limb = x.createRadialGradient(mx - R * 0.25, my - R * 0.25, R * 0.3, mx, my, R);
    limb.addColorStop(0, "rgba(0,0,0,0)");
    limb.addColorStop(1, "rgba(0,0,0,0.45)");
    x.fillStyle = limb;
    x.fillRect(mx - R, my - R, R * 2, R * 2);
    x.restore();
  }

  const { cols, max } = scene;
  const nc = Math.max(1, cols.length);
  // a year of weeks is long: on a narrow screen let the city run corner to corner
  // Fit the entire projected year at the widest point of the orbit.
  // On a laptop or desktop the city is a skyline in the frame, not a wall:
  // about 60% of the width, its towers well under the readouts and the nav.
  const wide = W >= 1024;
  const span = phone ? 0.96 : wide ? 0.6 : 0.8;
  const cell = Math.min(
    (W * span) / (Math.hypot(nc, 11) * Math.SQRT1_2 * Math.sqrt(3)),
    H / (wide ? 46 : 30)
  );
  // heights follow the square root of the count: one 200-commit day must not
  // flatten every ordinary day of the year into the ground
  const hk = Math.min(cell * 2.2, (H * (wide ? 0.2 : 0.3)) / Math.sqrt(Math.max(1, max)));
  const ang = lerp(-0.55, 0.35, ss(0, 1, p));
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const cx = W * 0.5;
  const cy = H * (phone ? 0.58 : wide ? 0.56 : 0.6);
  const P = (gx: number, gy: number, z: number): [number, number, number] => {
    const rx = gx * ca - gy * sa;
    const ry = gx * sa + gy * ca;
    return [cx + (rx - ry) * cell * 0.866, cy + (rx + ry) * cell * 0.5 - z * hk, rx + ry];
  };

  type Bar = { gx: number; gy: number; v: number; h: number; dep: number; day: HeatDay };
  const bars: Bar[] = [];
  cols.forEach((col, wi) => {
    col.forEach((day, di) => {
      const gx = wi - (nc - 1) / 2;
      const gy = (di - 3) * 1.6;
      const s = (wi / nc) * 0.6;
      const grow = ss(s, s + 0.32, p);
      bars.push({
        gx,
        gy,
        v: day.count,
        h: 0.12 + Math.sqrt(day.count) * grow,
        dep: P(gx, gy, 0)[2],
        day,
      });
    });
  });
  bars.sort((a, b) => a.dep - b.dep);

  // light comes from the moon: faces whose screen normal points toward it are brighter
  const s = 0.38;
  const tall: [number, number][] = [];
  let bestPt: [number, number] | null = null;
  for (const b of bars) {
    const c: [number, number][] = [
      [b.gx - s, b.gy - s * 1.4],
      [b.gx + s, b.gy - s * 1.4],
      [b.gx + s, b.gy + s * 1.4],
      [b.gx - s, b.gy + s * 1.4],
    ];
    const bot = c.map((q) => P(q[0], q[1], 0));
    const top = c.map((q) => P(q[0], q[1], b.h));
    const lv = Math.sqrt(b.v / Math.max(1, max));
    const faces = [0, 1, 2, 3]
      .map((i) => {
        const j = (i + 1) % 4;
        return { i, j, d: (bot[i][2] + bot[j][2]) / 2 };
      })
      .sort((a, b2) => a.d - b2.d);
    for (const f of faces) {
      const a0 = bot[f.i];
      const a1 = bot[f.j];
      // outward normal of this face on screen, compared to the direction of the moon
      const nx = a1[1] - a0[1];
      const ny = -(a1[0] - a0[0]);
      const fx = (a0[0] + a1[0]) / 2 - cx;
      const fy = (a0[1] + a1[1]) / 2 - cy;
      const sign = nx * fx + ny * fy > 0 ? 1 : -1;
      const lx = mx - (a0[0] + a1[0]) / 2;
      const ly = my - (a0[1] + a1[1]) / 2;
      const nl = Math.hypot(nx, ny) * Math.hypot(lx, ly) || 1;
      const lit = clamp(((nx * lx + ny * ly) * sign) / nl);
      const k = 0.42 + 0.38 * lit;
      x.beginPath();
      x.moveTo(a0[0], a0[1]);
      x.lineTo(a1[0], a1[1]);
      x.lineTo(top[f.j][0], top[f.j][1]);
      x.lineTo(top[f.i][0], top[f.i][1]);
      x.closePath();
      x.fillStyle = `rgb(${((110 + 140 * lv) * k) | 0},${((10 + 14 * lv) * k) | 0},${((20 + 20 * lv) * k) | 0})`;
      // Subpixel overlap closes transparent cracks between adjacent faces.
      x.strokeStyle = x.fillStyle;
      x.lineWidth = 0.55;
      x.stroke();
      x.fill();
    }
    x.beginPath();
    top.forEach((q, k) => (k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])));
    x.closePath();
    if (scene.empty) {
      // no data yet: the bare lot reads as a faint survey grid, not a black hole
      x.strokeStyle = "rgba(255,70,90,0.28)";
      x.lineWidth = 0.8;
      x.stroke();
      continue;
    }
    const hot = lv > 0.75;
    x.fillStyle = hot
      ? "#ff3a50"
      : `rgb(${(60 + 170 * lv) | 0},${(12 + 20 * lv) | 0},${(22 + 26 * lv) | 0})`;
    x.fill();
    if (hot || b.v === max) {
      const c0: [number, number] = [
        top.reduce((a, q) => a + q[0] / 4, 0),
        top.reduce((a, q) => a + q[1] / 4, 0),
      ];
      if (lv > 0.86) tall.push(c0);
      if (scene.best && b.day.date === scene.best.date) bestPt = c0;
    }
  }

  // embers off the hottest roofs
  tall.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const ph = (p * 3 + hash(i * 7 + k)) % 1;
      const a = (1 - ph) * ss(0.35, 0.6, p);
      x.fillStyle = `rgba(255,${(80 + 60 * hash(k + i)) | 0},70,${a})`;
      x.beginPath();
      x.arc(t[0] + Math.sin(ph * 9 + i) * 8, t[1] - ph * 90, 1.1 + hash(i + k * 3) * 1.4, 0, 7);
      x.fill();
    }
  });

  // crows lift off the tallest towers and fly into the moon, shrinking with distance
  const n = Math.min(phone ? 4 : 7, tall.length);
  for (let i = 0; i < n; i++) {
    const t = tall[Math.floor((i * tall.length) / n)];
    const st = 0.5 + i * 0.05;
    const f = ss(st, Math.min(1, st + 0.4), p);
    if (f <= 0) continue;
    const ox = mx + (hash(i + 9) - 0.5) * R * 1.6;
    const oy = my + (hash(i + 3) - 0.5) * R * 1.4;
    const crow: Crow = {
      x: lerp(t[0], ox, f),
      y: lerp(t[1], oy, f) - Math.sin(f * Math.PI) * R * (0.24 + hash(i) * 0.4),
      vx: ox - t[0],
      vy: (oy - t[1]) * 0.3 - Math.cos(f * Math.PI) * R * 0.5,
      size: (phone ? 22 : 30) * (1 - f * 0.55) * (0.85 + hash(i + 5) * 0.3),
      depth: 1,
      alpha: Math.min(1, f * 4),
      ...wingStroke(f * 5, i),
      hz: 0,
      gliding: false,
      modeLeft: 0,
      seed: i,
      age: 0,
    };
    drawCrow(x, crow);
  }

  // the best day, called out once the city has finished rising
  const ba = ss(0.72, 0.86, p);
  if (bestPt && scene.best && ba > 0) {
    const [bx, by] = bestPt;
    const label = `BEST DAY · ${scene.best.count} · ${new Date(scene.best.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    x.globalAlpha = ba;
    x.strokeStyle = "rgba(255,90,106,0.85)";
    x.lineWidth = 1;
    // canvas fonts can't read CSS variables; name the mono stack directly
    x.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    const tw = x.measureText(label).width;
    // lead the callout toward whichever side has room for the whole label
    const reach = 54 + tw + 12;
    const dir = bx + reach > W ? -1 : bx - reach < 0 ? 1 : bx > W * 0.6 ? -1 : 1;
    const lx = bx + dir * 54;
    const ly = by - 64;
    x.beginPath();
    x.moveTo(bx, by);
    x.lineTo(lx, ly);
    x.lineTo(lx + dir * (tw + 8), ly);
    x.stroke();
    x.fillStyle = "#ff5a6a";
    x.beginPath();
    x.arc(bx, by, 3, 0, 7);
    x.fill();
    x.fillStyle = "#f4f5f7";
    x.fillText(label, dir > 0 ? lx + 4 : lx - tw - 4, ly - 7);
    x.globalAlpha = 1;
  }
}

/**
 * Live Signals as a city: the last 12 months of GitHub contributions, one
 * tower per day, rising under the blood moon as you scroll. The numbers print
 * only once the city has finished rising, so no count is ever shown mid-way.
 */
export function CommitSkyline() {
  const [near, setNear] = useState(false);
  const [data, setData] = useState<GitHubData | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const prog = useRef(1);
  const size = useRef({ width: 0, height: 0 });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      rootMargin: "300% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near || data) return;
    let alive = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    fetch("/api/github", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((json: GitHubData) => {
        if (!alive) return;
        if (!json?.heatmap?.length) return setState("error");
        setData(json);
        setState("ok");
      })
      .catch(() => alive && setState("error"))
      .finally(() => clearTimeout(timeout));
    return () => {
      alive = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [attempt, near, data]);

  const scene = useMemo<Scene>(() => {
    if (!data) {
      // no data yet: an empty lot, 52 weeks of bare foundations
      const days = Array.from({ length: 364 }, (_, i) => ({ date: String(i), count: 0, level: 0 }));
      return { cols: grid(days), max: 1, best: null, empty: true };
    }
    const days = data.heatmap;
    const best = days.reduce<HeatDay | null>((a, d) => (!a || d.count > a.count ? d : a), null);
    return { cols: grid(days), max: Math.max(1, ...days.map((d) => d.count)), best };
  }, [data]);

  const paint = useCallback(() => {
    const cv = canvas.current;
    if (!cv || !near) return;
    draw(cv, scene, prog.current, size.current);
    root.current?.style.setProperty("--city", String(ss(0.45, 0.86, prog.current)));
  }, [scene, near]);

  // ScrollTrigger owns one stable runway. Fetching data or crossing
  // the preload boundary only replaces its painter.
  const render = useRef(paint);
  useEffect(() => {
    render.current = paint;
    if (!near) return;
    loadCrowAtlas();
    loadMoon(paint);
    paint();
    const ro = new ResizeObserver(([entry]) => {
      size.current = entry.contentRect;
      paint();
    });
    if (canvas.current) ro.observe(canvas.current);
    return () => ro.disconnect();
  }, [paint, near]);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;
      el.dataset.pin = "on";
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: storyEnd(el),
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          prog.current = self.progress;
          render.current();
        },
        onRefresh: (self) => {
          prog.current = self.progress;
          render.current();
        },
      });
      prog.current = st.progress;
      render.current();
      return () => {
        st.kill();
        delete el.dataset.pin;
        prog.current = 1;
        render.current();
      };
    },
    { scope: root }
  );

  const live = state === "ok" && data;
  const active = data ? data.heatmap.filter((d) => d.count > 0).length : 0;
  const readouts = live
    ? [
        { v: data.stats.totalCommits, l: "contributions" },
        { v: active, l: "active days" },
        { v: data.stats.currentStreak, l: "day streak" },
      ]
    : [];

  return (
    <div
      ref={root}
      aria-busy={state === "loading"}
      className="group/sky relative data-[pin=on]:h-[205svh]"
    >
      <div className="ap-track">
        <div
          data-dive-in
          data-dive-out
          className="ap-city relative h-[78svh] min-h-[460px] group-data-[pin=on]/sky:sticky group-data-[pin=on]/sky:top-0 group-data-[pin=on]/sky:h-lvh"
        >
          {/* where the moon settles on the canvas: the way on, into References */}
          <i data-portal aria-hidden className="ap-sky-portal" />
          <canvas
            data-free
            ref={canvas}
            aria-hidden
            className="absolute inset-0 block h-full w-full"
          />
          <p className="absolute top-[84px] left-0 max-w-[43vw] break-words font-mono sm:max-w-none text-[12px] text-ink-faint lg:top-[104px] lg:text-[13px]">
            <a
              href={`https://github.com/${data?.user.login ?? LOGIN}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-hairline-strong underline-offset-4 hover:text-ember-text hover:decoration-ember"
            >
              <span className="hidden sm:inline">github.com/</span>
              <span className="sm:hidden">@</span>{data?.user.login ?? LOGIN}
            </a>
            <span className="hidden sm:inline"> · </span>
            <span className={cn("block sm:inline", live ? "text-ember-text" : "")}>
              {live
                ? "last 12 months, one tower a day"
                : state === "loading"
                  ? "acquiring…"
                  : "no signal"}
            </span>
          </p>

          {state === "error" ? (
            <div className="absolute bottom-24 left-0 sm:bottom-20 flex flex-wrap items-center gap-3 font-mono text-[12px]">
              <p className="text-ink-faint">GitHub is offline.</p>
              <button
                type="button"
                onClick={() => {
                  setState("loading");
                  setAttempt((a) => a + 1);
                }}
                className="min-h-11 rounded-pill border border-hairline-strong px-4 text-ink transition-colors hover:border-ember hover:text-ember-text"
              >
                Retry
              </button>
            </div>
          ) : null}

          {live ? (
            <>
              <p className="sr-only">
                {data.stats.totalCommits.toLocaleString("en-US")} contributions on {active} active
                days over the last 12 months
                {scene.best
                  ? `, with the busiest day at ${scene.best.count} on ${scene.best.date}`
                  : ""}
                .
              </p>
              <dl className="ap-sky-read absolute bottom-24 left-0 sm:bottom-20 flex flex-wrap gap-x-8 gap-y-3">
                {readouts.map((r) => (
                  <div key={r.l} className="flex flex-col-reverse">
                    <dt className="mt-1.5 font-mono text-[12px] text-ink-faint uppercase lg:text-[13px]">{r.l}</dt>
                    <dd className="font-headline text-[clamp(1.6rem,3.4vw,2.75rem)] leading-none font-extrabold tracking-[-0.02em] text-ember-text tabular-nums">
                      {r.v.toLocaleString("en-US")}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

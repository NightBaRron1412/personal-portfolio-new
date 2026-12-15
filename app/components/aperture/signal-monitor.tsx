"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { useMotionGSAP } from "../ds/use-motion";

type HeatDay = { date: string; count: number; level: number };
type Commit = { sha: string; message: string; repo: string; date: string };
type GitHubData = {
  user: { login: string; avatarUrl: string; publicRepos: number; followers: number };
  recentCommits: Commit[];
  heatmap: HeatDay[];
  includesPrivateContributions: boolean;
  contributionSource?: "calendar" | "public-sample";
  stats: { totalCommits: number; activeDays: number; currentStreak: number; repos: number };
};

const W = 1000;
const H = 200;
const LOGIN = "NightBaRron1412";

/** Weekly totals, oldest first, from the daily heatmap. */
function weeks(days: HeatDay[]) {
  const out: number[] = [];
  for (let i = 0; i < days.length; i += 7) {
    out.push(days.slice(i, i + 7).reduce((s, d) => s + d.count, 0));
  }
  return out;
}

/** A smooth trace through the weekly totals, scaled to the box. */
function trace(values: number[]) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i): [number, number] => [
    (i / Math.max(1, values.length - 1)) * W,
    H - 14 - (v / max) * (H - 34),
  ]);
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx.toFixed(1)},${y0.toFixed(1)} ${mx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return { line: d, area: `${d} L${W},${H} L0,${H} Z`, max };
}

/** A flat line with a few faint blips: what the scope shows with no input. */
const FLAT = (() => {
  let d = `M0,${H - 14}`;
  for (let x = 20; x <= W; x += 20) {
    const blip = x % 260 === 0 ? -6 : x % 140 === 0 ? 3 : 0;
    d += ` L${x},${H - 14 + blip}`;
  }
  return d;
})();

/**
 * Live Signals as a GPU monitor, in the style of rocm-smi: the last six
 * months of GitHub activity are drawn as a utilization trace while you
 * scroll, then the readouts and a tail of recent commits print. With no
 * answer from GitHub the scope shows a flat line and a retry.
 */
export function SignalMonitor() {
  const [data, setData] = useState<GitHubData | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const area = useRef<SVGPathElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout>;
    const load = () => {
      timeout = setTimeout(() => controller.abort(), 25000);
      return fetch("/api/github", { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((json: GitHubData) => {
          if (!alive) return;
          if (!json?.heatmap?.length) return setState("error");
          setData(json);
          setState("ok");
        })
        .catch(() => alive && setState("error"))
        .finally(() => clearTimeout(timeout));
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void load();
      },
      { rootMargin: "500px" }
    );
    if (root.current) observer.observe(root.current);
    return () => {
      alive = false;
      controller.abort();
      clearTimeout(timeout);
      observer.disconnect();
    };
  }, [attempt]);

  const wk = useMemo(() => (data ? weeks(data.heatmap) : []), [data]);
  const shape = useMemo(() => (wk.length > 1 ? trace(wk) : null), [wk]);
  const active = data ? data.heatmap.filter((d) => d.count > 0).length : 0;

  // The trace draws itself as the monitor scrolls up the screen; the readouts
  // print once it reaches the right edge, so no number is ever shown mid-count.
  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const ln = line.current;
      if (!el || !ln || !shape || reduced) return;
      const len = ln.getTotalLength();
      el.dataset.armed = "";
      const draw = (p: number) => {
        ln.style.strokeDasharray = `${len}`;
        ln.style.strokeDashoffset = `${len * (1 - p)}`;
        if (area.current) area.current.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
        if (cursor.current) {
          cursor.current.style.left = `${p * 100}%`;
          cursor.current.style.opacity = p > 0.01 && p < 0.99 ? "1" : "0";
        }
        el.toggleAttribute("data-done", p >= 0.98);
      };
      const st = { p: 0 };
      draw(0);
      const tw = gsap.to(st, {
        p: 1,
        ease: "none",
        onUpdate: () => draw(st.p),
        scrollTrigger: { trigger: el, start: "top 80%", end: "top 25%", scrub: 0.4 },
      });
      return () => {
        tw.scrollTrigger?.kill();
        tw.kill();
        delete el.dataset.armed;
        el.removeAttribute("data-done");
        ln.style.strokeDasharray = "";
        ln.style.strokeDashoffset = "";
        if (area.current) area.current.style.clipPath = "";
        if (cursor.current) cursor.current.style.opacity = "0";
      };
    },
    { scope: root, dependencies: [shape] }
  );

  const live = state === "ok" && data;
  const readouts = live
    ? [
        { v: data.stats.totalCommits, l: "contributions" },
        { v: active, l: "active days" },
        { v: data.stats.currentStreak, l: "day streak" },
        { v: data.stats.repos, l: "public repos" },
      ]
    : [];

  return (
    <div
      ref={root}
      aria-busy={state === "loading"}
      className="ap-smi rounded-2xl border border-hairline bg-[#0a0406]/70 font-mono text-[12px] sm:text-[13px]"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-hairline px-4 py-3 sm:px-5">
        <p className="text-ink-faint">
          <span className="text-ink">amir-smi</span> ·{" "}
          <a
            href={`https://github.com/${data?.user.login ?? LOGIN}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-hairline-strong underline-offset-4 hover:text-ember-text hover:decoration-ember"
          >
            github.com/{data?.user.login ?? LOGIN}
          </a>
        </p>
        <p className={cn(live ? "text-ember-text" : "text-ink-faint")}>
          {live ? "● live · last 6 months" : state === "loading" ? "acquiring…" : "no signal"}
        </p>
      </header>

      <div className="px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="flex items-baseline justify-between text-ink-faint">
          <span>activity / week</span>
          {shape ? <span>peak {shape.max}</span> : null}
        </div>
        <div className="relative mt-2">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="block h-36 w-full sm:h-44"
            role="img"
            aria-label={
              shape
                ? `Weekly GitHub activity over the last six months, peaking at ${shape.max} in a week.`
                : "No activity data right now."
            }
          >
            <defs>
              <linearGradient id="ap-smi-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--ap-ember)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="var(--ap-ember)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1="0"
                x2={W}
                y1={H * f}
                y2={H * f}
                stroke="var(--ap-hairline)"
                strokeDasharray="4 6"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {shape ? (
              <>
                <path ref={area} d={shape.area} fill="url(#ap-smi-fill)" />
                <path
                  ref={line}
                  d={shape.line}
                  fill="none"
                  stroke="var(--ap-ember)"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  className="drop-shadow-[0_0_6px_rgba(240,24,46,0.7)]"
                />
              </>
            ) : (
              <path
                d={FLAT}
                fill="none"
                stroke="var(--ap-ink-faint)"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
                className={cn(state === "loading" && "animate-pulse")}
              />
            )}
          </svg>
          <span
            ref={cursor}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 w-px bg-ember opacity-0 shadow-[0_0_10px_rgba(240,24,46,0.9)]"
          />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-ink-faint">
          <span>6 mo ago</span>
          <span>now</span>
        </div>
      </div>

      {state === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <p className="text-ink-faint">GitHub is not answering right now.</p>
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
          <dl className="ap-smi-read mt-4 grid grid-cols-2 gap-px border-t border-hairline bg-hairline sm:grid-cols-4">
            {readouts.map((r) => (
              <div key={r.l} className="bg-[#0a0406] px-4 py-3 sm:px-5">
                <dt className="text-[11px] text-ink-faint uppercase">{r.l}</dt>
                <dd className="mt-1 font-headline text-[clamp(1.4rem,2.4vw,2rem)] leading-none font-extrabold tracking-[-0.02em] text-ember-text tabular-nums">
                  {r.v.toLocaleString("en-US")}
                </dd>
              </div>
            ))}
          </dl>
          {data.recentCommits.length ? (
            <div className="ap-smi-read border-t border-hairline px-4 py-3 sm:px-5">
              <p className="text-ink-faint">$ git log --oneline -5</p>
              <ul className="mt-2 space-y-1.5">
                {data.recentCommits.slice(0, 5).map((c) => (
                  <li key={c.sha} className="flex items-baseline gap-3">
                    <span className="shrink-0 text-ember-text">{c.sha.slice(0, 7)}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-muted">{c.message}</span>
                    <span className="hidden shrink-0 text-[11px] text-ink-faint sm:inline">
                      {c.date
                        ? formatDistanceToNowStrict(new Date(c.date), { addSuffix: true })
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {data.contributionSource === "public-sample" ? (
            <p className="border-t border-hairline px-4 py-3 text-[11px] text-ink-faint sm:px-5">
              Showing a sample of recent public commits; the full history is unavailable right now.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

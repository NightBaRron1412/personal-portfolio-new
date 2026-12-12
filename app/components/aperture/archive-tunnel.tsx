"use client";

import { useEffect, useRef, useState } from "react";
import { archive, archiveTags } from "@/lib/work";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { useLenis } from "../ds/smooth-scroll";
import { useMotionGSAP } from "../ds/use-motion";

type Tag = (typeof archiveTags)[number];

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const pad = (n: number) => String(n).padStart(2, "0");
const RINGS = 9;
const STREAKS = 14;
// streaks run along the tunnel walls: [x vw, y svh] from the center
const WALL = Array.from({ length: STREAKS }, (_, i) => {
  const a = (i / STREAKS) * Math.PI * 2 + 0.3;
  return [Math.cos(a) * 46, Math.sin(a) * 32];
});

/**
 * The archive on phones: a crimson tunnel. The section pins and each project
 * flies out of the depth to the front, one at a time, while the tunnel's
 * frames stream past. The filter rebuilds the tunnel and rewinds to its start.
 */
export function ArchiveTunnel() {
  const root = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const [tag, setTag] = useState<Tag>("All");
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const list = archive.filter((p) => tag === "All" || p.tag === tag);
  const n = list.length;

  const rewind = useRef(false);
  // Lenis owns the scroll position on desktop: a native scrollTo gets overridden by its
  // stale target, which left the page wherever the shorter tunnel clamped it (Experience)
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);
  const goTo = (top: number, smooth: boolean) => {
    const l = lenisRef.current;
    if (l) l.scrollTo(top, smooth ? { duration: 1.1 } : { immediate: true, force: true });
    else window.scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
  };
  const jumpTo = useRef<(i: number) => void>(() => {});

  useMotionGSAP(
    () => {
      const el = pin.current;
      if (!el) return;
      // a filter change rebuilds the tunnel: cut back to its mouth, like a new shot
      if (rewind.current) {
        rewind.current = false;
        gsap.fromTo(
          el.querySelector("[data-cut]"),
          { autoAlpha: 1, scaleX: 0.2 },
          { autoAlpha: 0, scaleX: 1.6, duration: 0.55, ease: "power2.out" }
        );
        goTo(el.getBoundingClientRect().top + window.scrollY, false);
      }
      const q = gsap.utils.selector(el);
      const rings = q("[data-ring]") as HTMLElement[];
      const streaks = q("[data-streak]") as HTMLElement[];
      const cards = q("[data-tcard]") as HTMLElement[];
      const scans = cards.map((c) => c.querySelector<HTMLElement>("[data-tscan]"));
      const ticks = q("[data-tick]") as HTMLElement[];
      const hud = q("[data-thud]")[0] as HTMLElement;
      const count = cards.length;
      const span = Math.max(count - 1 + 0.5, 0.5);
      const run = (p: number) => {
        const u = p * span;
        const g = Math.floor(u);
        const pos = Math.min(count - 1, g + ss(0.3, 0.8, u - g));
        // how fast we are flying: high between cards, still while one is read
        const speed = Math.min(1, Math.abs(pos - Math.round(pos)) * 2.4);
        const travel = p * Math.max(count, 2) * 700;
        rings.forEach((r, i) => {
          const z = ((i * 450 + travel) % (RINGS * 450)) - 3600;
          r.style.transform = `translateZ(${z}px)`;
          r.style.opacity = (ss(-3600, -1400, z) * (1 - ss(-100, 500, z)) * 0.7).toFixed(3);
        });
        streaks.forEach((s, i) => {
          const z = ((i * 260 + travel * 1.6) % (STREAKS * 260)) - 3400;
          s.style.transform = `translate3d(${s.dataset.x}vw,${s.dataset.y}svh,${z.toFixed(1)}px) rotateX(90deg)`;
          s.style.opacity = (
            ss(-3400, -1200, z) *
            (1 - ss(-200, 300, z)) *
            (0.35 + 0.65 * speed)
          ).toFixed(3);
          s.style.height = `${40 + speed * 220}px`;
        });
        cards.forEach((c, i) => {
          const d = i - pos; // > 0 still ahead in the tunnel, < 0 already passed
          const z = -d * 1100;
          const op = z < 0 ? 1 - Math.min(1, -z / 3300) : 1 - Math.min(1, z / 380);
          const blur = z < -40 ? Math.min(7, -z / 260) : z > 60 ? Math.min(6, z / 60) : 0;
          // cards come in along a gentle S curve and settle dead center
          const side = i % 2 ? 1 : -1;
          const swing = ss(0, 1.2, Math.max(0, d));
          const x = side * swing * 9;
          const ry = side * swing * -14;
          const rz = side * swing * 3;
          const front = Math.abs(z) < 140;
          c.style.transform = `translate3d(${x.toFixed(2)}vw,-50%,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
          c.style.opacity = op.toFixed(3);
          c.style.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : "none";
          c.style.zIndex = String(100 - i);
          c.style.pointerEvents = front ? "auto" : "none";
          c.dataset.front = front ? "true" : "false";
          // a scan line crosses the card as it lands
          const scan = scans[i];
          if (scan) {
            const k = ss(260, 0, Math.abs(z));
            scan.style.top = `${(k * 100).toFixed(1)}%`;
            scan.style.opacity = k > 0.02 && k < 0.98 ? "1" : "0";
          }
        });
        const cur = Math.round(pos);
        ticks.forEach((t, i) => (t.dataset.state = i === cur ? "on" : i < cur ? "done" : ""));
        if (hud) hud.textContent = `${pad(cur + 1)} / ${pad(count)}`;
      };
      run(0);
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => run(self.progress),
        onRefresh: (self) => run(self.progress),
      });
      jumpTo.current = (i: number) => {
        const p = Math.min(1, i / span);
        goTo(st.start + (st.end - st.start) * p, true);
      };
      // the pin's height follows the number of cards: re-measure what is below
      ScrollTrigger.refresh();
      return () => st.kill();
    },
    { scope: root, dependencies: [tag] }
  );

  const choose = (t: Tag) => {
    if (t === tag) return;
    rewind.current = true;
    setTag(t);
  };

  return (
    <div ref={root}>
      <h3 className="font-headline text-[clamp(1.6rem,2.6vw,2.2rem)] leading-tight font-bold tracking-[-0.02em] text-ink">
        The archive
      </h3>
      <p className="mt-2 max-w-[56ch] font-body text-[16px] text-ink-muted">
        Products, tools and experiments.
      </p>
      <div
        ref={pin}
        className="relative -mx-4 mt-4 sm:-mx-6 lg:mx-[calc(50%-50vw)]"
        style={{ height: `${(n + 1) * 75}svh` }}
      >
        <div className="sticky top-0 h-svh overflow-hidden ap-stage-fade">
          <div aria-hidden className="ap-die-sky" />
          <div className="absolute inset-x-4 top-[92px] z-10 flex justify-between font-mono text-[11.5px] text-ink-faint sm:inset-x-6 lg:inset-x-[max(2.5rem,calc(50vw-36rem))] lg:top-[120px] lg:text-[12.5px]">
            <span data-thud className="text-ember-text">
              01 / {pad(n)}
            </span>
            <span>archive{tag !== "All" ? ` · ${tag.toLowerCase()}` : ""}</span>
          </div>
          <div className="ap-tun">
            {/* the corridor: four rails run from the corners to the vanishing point */}
            <svg
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {[
                [0, 0],
                [100, 0],
                [0, 100],
                [100, 100],
              ].map(([x, y]) => (
                <line
                  key={`${x}-${y}`}
                  x1={x}
                  y1={y}
                  x2={50}
                  y2={50}
                  stroke="url(#ap-tun-rail)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <defs>
                <linearGradient
                  id="ap-tun-rail"
                  gradientUnits="userSpaceOnUse"
                  x1="0"
                  y1="0"
                  x2="50"
                  y2="50"
                >
                  <stop offset="0" stopColor="#f0283c" stopOpacity="0.5" />
                  <stop offset="1" stopColor="#f0283c" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>
            {Array.from({ length: RINGS }, (_, i) => (
              <div key={i} aria-hidden data-ring className="ap-tun-ring" />
            ))}
            {WALL.map(([x, y], i) => (
              <i
                key={i}
                aria-hidden
                data-streak
                data-x={x.toFixed(1)}
                data-y={y.toFixed(1)}
                className="ap-tun-streak"
              />
            ))}
            {list.map((p) => (
              <article key={p.title} data-tcard className="ap-tun-card">
                <i aria-hidden data-tscan className="ap-tun-scan" />
                <p className="font-mono text-[12px] text-ink-faint">{p.category}</p>
                <h4 className="mt-1.5 font-headline text-[26px] lg:mt-2 lg:text-[40px] leading-[1.05] font-extrabold tracking-[-0.02em] text-ink [font-stretch:112%]">
                  {p.title}
                </h4>
                <p className="mt-2 line-clamp-3 font-body text-[14.5px] leading-relaxed text-ink-muted lg:mt-4 lg:line-clamp-4 lg:text-[17px]">
                  {p.description}
                </p>
                <p className="mt-3 font-mono text-[11.5px] leading-relaxed text-ember-text lg:mt-5 lg:text-[13px]">
                  {p.tech.join(" · ")}
                </p>
                {p.repo || p.demo ? (
                  <div className="mt-3 flex gap-5 font-body text-[14px] font-semibold">
                    {p.repo ? (
                      <a
                        href={p.repo}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex min-h-11 items-center text-ink underline decoration-hairline-strong underline-offset-4"
                      >
                        Code
                      </a>
                    ) : null}
                    {p.demo ? (
                      <a
                        href={p.demo}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex min-h-11 items-center text-ink underline decoration-hairline-strong underline-offset-4"
                      >
                        {p.demo.includes("github.com") ? "Download" : "Live"}
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
          <div className="absolute inset-x-4 top-[118px] z-20 sm:inset-x-6 lg:inset-x-0 lg:top-[150px] lg:flex lg:justify-center">
            <div
              role="group"
              aria-label="Filter projects"
              data-ready={ready ? "true" : undefined}
              className="flex rounded-pill border border-hairline bg-obsidian/75 p-1 backdrop-blur-md lg:w-[460px]"
            >
              {archiveTags.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tag === t}
                  onClick={() => choose(t)}
                  className={cn(
                    "min-h-9 flex-1 rounded-pill px-1 font-body text-[13px] font-semibold transition-[background-color,color,box-shadow] duration-300 ease-spring",
                    tag === t
                      ? "bg-ember text-white shadow-[0_0_18px_rgba(240,40,60,0.45)]"
                      : "text-ink-muted hover:text-ink"
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <ol className="absolute inset-x-0 bottom-[calc(20px+env(safe-area-inset-bottom))] z-20 flex justify-center gap-0.5">
            {list.map((p, i) => (
              <li key={p.title}>
                <button
                  type="button"
                  data-tick
                  onClick={() => jumpTo.current(i)}
                  aria-label={`Project ${i + 1}: ${p.title}`}
                  className="ap-tun-tick"
                />
              </li>
            ))}
          </ol>
          {/* the cut when the filter rebuilds the tunnel */}
          <i aria-hidden data-cut className="ap-tun-cut" />
        </div>
      </div>
    </div>
  );
}

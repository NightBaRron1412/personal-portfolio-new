"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { ArrowUpRight, Gamepad2 } from "lucide-react";
import GAMES from "@/data/games.json";
import META from "@/data/games.meta.json";
import { ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";
import { useMotionGSAP } from "./ds/use-motion";
import { useMotionPreference } from "../motion-provider";
import { storyEnd } from "./aperture/seams";

type Meta = {
  appid: string | null;
  cover: string | null;
  wide?: boolean;
  year: string | null;
  genres: string[];
  url: string | null;
};

const meta = META as unknown as Record<string, Meta>;
const PLATFORMS = [...new Set(GAMES.flatMap((g) => g.platforms))];
const nowPlaying = GAMES.find((g) => /playing/i.test(g.status ?? ""));
type Game = (typeof GAMES)[number];

function HudStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <span className="mono text-[11px]">
      <span className="text-text-faint">{label} </span>
      <span className={accent ? "font-semibold text-text-primary" : "text-text-primary"}>
        {value}
      </span>
    </span>
  );
}

function Cover({ m, title, onReady }: { m: Meta; title: string; onReady: () => void }) {
  const [failed, setFailed] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  const finishLoading = useCallback(
    (image: HTMLImageElement) => {
      void image
        .decode()
        .catch(() => {})
        .then(onReady);
    },
    [onReady]
  );

  // A cached image can finish before React attaches its onLoad handler.
  useEffect(() => {
    const image = imageRef.current;
    if (!image?.complete) return;
    if (image.naturalWidth) finishLoading(image);
    else {
      setFailed(true);
      onReady();
    }
  }, [finishLoading, onReady]);

  const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    finishLoading(event.currentTarget);
  };
  const handleError = () => {
    setFailed(true);
    onReady();
  };

  if (!m.cover || failed) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center p-3 text-center"
        style={{ background: "var(--gradient)" }}
      >
        <span className="font-display text-base font-semibold text-text-on-accent">{title}</span>
      </div>
    );
  }
  if (m.wide) {
    // landscape header → full art on a blurred fill so it reads as a cover
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={m.cover}
          alt=""
          aria-hidden
          loading="eager"
          decoding="async"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-55 blur-xl"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imageRef}
          data-game-cover
          src={m.cover}
          alt={`${title} cover`}
          onLoad={handleLoad}
          onError={handleError}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 m-auto h-auto w-full object-contain"
        />
      </>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imageRef}
      data-game-cover
      src={m.cover}
      alt={`${title} cover`}
      onLoad={handleLoad}
      onError={handleError}
      loading="lazy"
      decoding="async"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

function GameCard({ game, index }: { game: Game; index: number }) {
  const m = meta[game.slug] ?? ({} as Meta);
  const playing = /playing/i.test(game.status ?? "");
  const detail = [m.year, ...(m.genres ?? [])].filter(Boolean).join(" · ");
  const [coverReady, setCoverReady] = useState(!m.cover);
  const markCoverReady = useCallback(() => setCoverReady(true), []);

  return (
    <Reveal
      ready={coverReady}
      variant="game"
      threshold={0.05}
      delay={(index % 2) * 90}
      className="game-reveal"
    >
      <a
        data-game-card
        href={m.url ?? undefined}
        target={m.url ? "_blank" : undefined}
        rel="noopener noreferrer"
        className={cn(
          "group relative block aspect-2/3 overflow-hidden rounded-xl border border-border-subtle bg-bg-elevated transition-[border-color,box-shadow] duration-300 hover:border-accent hover:ring-2 hover:ring-accent/50",
          playing && "border-accent/40 shadow-glow ring-1 ring-accent/30"
        )}
      >
        <Cover m={m} title={game.title} onReady={markCoverReady} />

        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 translate-x-[-160%] skew-x-[-16deg] bg-linear-to-r from-transparent via-white/25 to-transparent group-hover:animate-[gameSheen_0.75s_ease-out]"
        />

        <span className="num pointer-events-none absolute right-1.5 top-0.5 z-10 text-2xl font-bold text-white/20 mix-blend-overlay">
          {String(index + 1).padStart(2, "0")}
        </span>

        {game.status ? (
          <span
            className={cn(
              "absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium backdrop-blur-xs",
              playing
                ? "bottom-16 top-auto border-accent/70 bg-black/80 text-accent"
                : "border-white/20 bg-black/55 text-white"
            )}
          >
            {playing ? (
              <span className="relative inline-flex h-1 w-1 rounded-full bg-accent" />
            ) : null}
            {game.status.charAt(0).toUpperCase() + game.status.slice(1)}
          </span>
        ) : null}

        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 via-black/45 to-transparent p-2.5 transition-opacity duration-300 group-hover:opacity-0">
          <h3 className="truncate text-xs font-semibold text-white">{game.title}</h3>
          {m.year || game.platforms?.[0] ? (
            <div className="mono mt-0.5 text-[10px] text-white/65">
              {[m.year, game.platforms?.[0]].filter(Boolean).join(" · ")}
            </div>
          ) : null}
        </div>

        <div className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-black/95 via-black/80 to-black/20 p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <h3 className="text-sm font-semibold leading-tight text-white">{game.title}</h3>
          {detail ? <div className="mono mt-1 text-[11px] text-accent">{detail}</div> : null}
          <p className="mt-2 text-[13px] leading-relaxed text-white/90">{game.note}</p>
          <div className="mt-3 flex flex-wrap gap-1">
            {game.platforms.map((platform) => (
              <span
                key={platform}
                className="mono rounded-sm border border-white/25 px-1.5 py-0.5 text-[9px] text-white/85"
              >
                {platform}
              </span>
            ))}
          </div>
          {m.url ? (
            <span className="mono mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-accent">
              ▶ VIEW ON STEAM <ArrowUpRight className="h-3 w-3" />
            </span>
          ) : null}
        </div>
      </a>
    </Reveal>
  );
}

/**
 * "Off the Clock". With motion, a short fall down the Sharingan vortex, one
 * game at a time in front, its note below. Reduced motion (and the first
 * paint) get the cover grid.
 */
export function Games() {
  const { hydrated, motionEnabled } = useMotionPreference();
  const hud = (
    <p className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-[12px] text-ink-faint">
      <span className="inline-flex items-center gap-2 text-ink">
        <Gamepad2 className="size-4 text-ember-text" aria-hidden /> PLAYER · NightBaRron1412
      </span>
      <HudStat label="Library" value={`${GAMES.length} titles`} />
      <HudStat label="Platforms" value={PLATFORMS.slice(0, 3).join(" · ")} />
      {nowPlaying ? <HudStat label="Now playing" value={nowPlaying.title} accent /> : null}
    </p>
  );
  // with motion the player card rides inside the vortex scene, so nothing
  // scrolls between the scene before and this one
  if (hydrated && motionEnabled) return <GameVortex hud={hud} />;
  return (
    <div className="space-y-5">
      {hud}
      <Shelf />
    </div>
  );
}

function Shelf() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {GAMES.map((game, index) => (
        <GameCard key={game.slug} game={game} index={index} />
      ))}
    </div>
  );
}

/** Three tomoe on a ring, each a head with a tail sweeping back along the ring. */
function tomoe(
  x: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  s: number,
  a: number
) {
  for (let k = 0; k < 3; k++) {
    const t = a + (k * Math.PI * 2) / 3;
    const hx = cx + Math.cos(t) * r;
    const hy = cy + Math.sin(t) * r;
    x.beginPath();
    x.arc(hx, hy, s, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.moveTo(hx + Math.cos(t + Math.PI / 2) * s, hy + Math.sin(t + Math.PI / 2) * s);
    x.quadraticCurveTo(
      cx + Math.cos(t - 0.35) * r * 1.28,
      cy + Math.sin(t - 0.35) * r * 1.28,
      cx + Math.cos(t - 0.95) * r * 1.05,
      cy + Math.sin(t - 0.95) * r * 1.05
    );
    x.quadraticCurveTo(
      cx + Math.cos(t - 0.4) * r * 1.02,
      cy + Math.sin(t - 0.4) * r * 1.02,
      hx + Math.cos(t - Math.PI / 2) * s,
      hy + Math.sin(t - Math.PI / 2) * s
    );
    x.fill();
  }
}

/**
 * The Sharingan vortex: a short, fast fall down a spiral of covers into a
 * turning three-tomoe iris. Covers stay drained red until they reach you, then
 * show in full color; the one in front is the one described.
 */
function GameVortex({ hud }: { hud: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLUListElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [front, setFront] = useState(0);
  const noop = useCallback(() => {}, []);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const ul = ring.current;
      const cv = canvas.current;
      if (!el || !ul || !cv || reduced) return;
      el.dataset.pin = "on";
      const cards = Array.from(ul.children) as HTMLElement[];
      const n = cards.length;
      const ctx = cv.getContext("2d");
      const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

      let W = 0;
      let H = 0;
      const size = () => {
        W = cv.clientWidth;
        H = cv.clientHeight;
      };
      size();
      const eye = (p: number) => {
        if (!ctx) return;
        const dpr = Math.min(1.5, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
          cv.width = Math.round(W * dpr);
          cv.height = Math.round(H * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const cx = W / 2;
        const cy = H / 2;
        const M = Math.hypot(W, H) / 2;
        // rings rushing outward: the fall
        for (let k = 0; k < 14; k++) {
          const f = (k / 14 + p * 3) % 1;
          ctx.strokeStyle = `rgba(240,24,46,${0.04 + 0.2 * f})`;
          ctx.lineWidth = 1 + f * 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.pow(f, 2.2) * M, 0, Math.PI * 2);
          ctx.stroke();
        }
        // the iris at the vanishing point, three tomoe turning around the cover in front
        const R = Math.min(W, H) * 0.42;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.5);
        g.addColorStop(0, "rgba(190,10,30,0.85)");
        g.addColorStop(0.6, "rgba(110,0,16,0.55)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#050203";
        tomoe(ctx, cx, cy, R * 0.62, R * 0.07, p * Math.PI * 6);
      };

      const place = (p: number) => {
        // hold the first and last cover square in front at either end
        const pos = p * (n - 1);
        const RR = Math.min(W * 0.3, 360);
        cards.forEach((c, i) => {
          const d = i - pos;
          // A cover that has flown past the camera is gone. Left in place it
          // keeps coming closer (translateZ grows toward the 900px perspective)
          // and its projected size heads for infinity: invisible at opacity 0,
          // but iOS still allocates a layer that big and kills the tab.
          if (d < -0.7 || d > 4.65) {
            c.style.visibility = "hidden";
            c.style.transform = "translate3d(0,0,-2000px)";
            c.style.opacity = "0";
            return;
          }
          c.style.visibility = "";
          const a = i * 1.05 + p * 3.2;
          const r = RR * clamp(Math.abs(d) * 1.3);
          c.style.transform = `translate3d(${(Math.cos(a) * r).toFixed(1)}px,${(Math.sin(a) * r * 0.55).toFixed(1)}px,${(-d * (d < 0 ? 310 : 575)).toFixed(1)}px) rotateY(${(-Math.cos(a) * 14 * clamp(Math.abs(d))).toFixed(2)}deg) rotateZ(${(Math.sin(a) * 9 * clamp(Math.abs(d))).toFixed(2)}deg)`;
          c.style.opacity = String(
            d < -0.7
              ? 0
              : clamp(1.3 - Math.abs(d) * 0.28) * (d < -0.25 ? clamp((d + 0.7) / 0.45) : 1)
          );
          c.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
          const red = clamp(Math.abs(d) * 1.6);
          c.style.filter =
            red > 0.02
              ? `grayscale(${red.toFixed(2)}) sepia(${red.toFixed(2)}) hue-rotate(${(-50 * red).toFixed(1)}deg) saturate(${(1 + 2.5 * red).toFixed(2)}) brightness(${(1 - 0.45 * red).toFixed(2)})`
              : "";
        });
        const f = Math.round(clamp(pos, 0, n - 1));
        setFront((cur) => (cur === f ? cur : f));
        eye(p);
      };
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: storyEnd(el),
        invalidateOnRefresh: true,
        onRefresh: (self) => { size(); place(self.progress); },
        onUpdate: (self) => place(self.progress),
      });
      place(st.progress);
      return () => {
        st.kill();
        delete el.dataset.pin;
        cards.forEach((c) => {
          c.style.transform = "";
          c.style.visibility = "";
          c.style.zIndex = "";
          c.style.opacity = "";
          c.style.filter = "";
        });
        ctx?.clearRect(0, 0, cv.width, cv.height);
      };
    },
    { scope: root }
  );

  const game = GAMES[front];
  const m = meta[game.slug] ?? ({} as Meta);
  const detail = [m.year, ...(m.genres ?? [])].filter(Boolean).join(" · ");
  return (
    <div ref={root} className="relative h-[236svh]">
      <div className="ap-track">
      {/* The stage itself is full-bleed (its padding puts the copy back on the
          content column), so the iris and its rings reach the screen edges,
          and so does the mask the cut from the quotes paints on the stage: a
          mask clips at the box, and a column-wide box cut the red off in two
          hard vertical lines. */}
      <div data-dive-in data-dive-out data-portal-sel='a[aria-current="true"]' className="sticky top-0 mx-[calc(50%-50vw)] h-lvh px-[calc(50vw-50%)]">
        <canvas data-free
          ref={canvas}
          aria-hidden
          className="absolute inset-0 block h-full w-full"
        />
        <div className="relative h-full">
        <div className="absolute inset-x-0 top-[92px] z-[200] lg:top-[120px]">
          {hud}
        </div>
        <div className="absolute inset-x-0 top-0 bottom-[6svh] perspective-[900px]">
          <ul ref={ring} aria-label="Games" className="absolute inset-0 transform-3d">
            {GAMES.map((g, i) => {
              const gm = meta[g.slug] ?? ({} as Meta);
              return (
                <li
                  key={g.slug}
                  className="pointer-events-none absolute top-1/2 left-1/2 -mt-[calc(min(245px,42vw,26svh)*0.75)] -ml-[calc(min(245px,42vw,26svh)*0.5)] w-[min(245px,42vw,26svh)] will-change-transform"
                >
                  <a
                    href={gm.url ?? undefined}
                    target={gm.url ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    aria-current={i === front ? "true" : undefined}
                    className="pointer-events-auto relative block aspect-2/3 overflow-hidden rounded-xl bg-core shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
                  >
                    <Cover m={gm} title={g.title} onReady={noop} />
                    <span className="sr-only">{g.title}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <div
          aria-live="polite"
          className="absolute bottom-10 left-0 z-[200] max-w-[min(520px,88vw)]"
        >
          <p className="font-mono text-[12px] text-ink-faint">
            <span className="text-ember-text">{String(front + 1).padStart(2, "0")}</span> /{" "}
            {String(GAMES.length).padStart(2, "0")}
            {game.status ? <span> · {game.status}</span> : null}
            {detail ? <span> · {detail}</span> : null}
          </p>
          <h3 className="mt-2 font-headline text-[clamp(1.6rem,3.6vw,3.2rem)] leading-[1.02] font-bold tracking-[-0.03em] text-ink">
            {game.title}
          </h3>
          <p className="mt-2 max-w-[44ch] font-body text-[15px] leading-relaxed text-ink-muted sm:text-[16px]">
            {game.note}
          </p>
        </div>
        </div>
      </div>
      </div>
    </div>
  );
}

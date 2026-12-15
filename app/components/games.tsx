"use client";

import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { ArrowUpRight, Gamepad2 } from "lucide-react";
import GAMES from "@/data/games.json";
import META from "@/data/games.meta.json";
import { ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";
import { useMotionGSAP } from "./ds/use-motion";
import { useMotionPreference } from "../motion-provider";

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
 * "Off the Clock". With motion, the shelf is a ring of covers that turns as
 * you scroll, one game at a time to the front, its note beside it. Reduced
 * motion (and the first paint) get the cover grid.
 */
export function Games() {
  const { hydrated, motionEnabled } = useMotionPreference();
  return (
    <div className="space-y-5">
      <p className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-[12px] text-ink-faint">
        <span className="inline-flex items-center gap-2 text-ink">
          <Gamepad2 className="size-4 text-ember-text" aria-hidden /> PLAYER · NightBaRron1412
        </span>
        <HudStat label="Library" value={`${GAMES.length} titles`} />
        <HudStat label="Platforms" value={PLATFORMS.slice(0, 3).join(" · ")} />
        {nowPlaying ? <HudStat label="Now playing" value={nowPlaying.title} accent /> : null}
      </p>
      {hydrated && motionEnabled ? <GameRing /> : <Shelf />}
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

function GameRing() {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLUListElement>(null);
  const [front, setFront] = useState(0);
  const noop = useCallback(() => {}, []);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const ul = ring.current;
      if (!el || !ul || reduced) return;
      const cards = Array.from(ul.children) as HTMLElement[];
      let w = 200;
      const measure = () => {
        w = (cards[0]?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 200;
      };
      const ss = (x: number) => x * x * (3 - 2 * x);
      const place = (p: number) => {
        // each cover rests at the front for a beat, then the shelf slides on
        const raw = p * (cards.length - 1);
        const k = Math.min(cards.length - 1, Math.floor(raw));
        const frac = raw - k;
        const pos = k + ss(Math.min(1, Math.max(0, (frac - 0.3) / 0.4)));
        cards.forEach((c, i) => {
          const rel = i - pos;
          const d = Math.min(Math.abs(rel), 3.5);
          const side = Math.sign(rel);
          const x = rel * w * 0.5 + side * Math.min(1, d) * w * 0.32;
          const rot = -Math.max(-1, Math.min(1, rel)) * 52;
          c.style.transform = `translate3d(${x.toFixed(1)}px,0,${(-d * 150).toFixed(1)}px) rotateY(${rot.toFixed(2)}deg)`;
          c.style.zIndex = String(100 - Math.round(d * 10));
          c.style.opacity = String(Math.max(0, 1 - Math.max(0, d - 0.5) * 0.3).toFixed(3));
          c.style.filter = `brightness(${(1 - Math.min(d, 2) * 0.32).toFixed(3)})`;
        });
        const f = Math.round(pos);
        setFront((cur) => (cur === f ? cur : f));
      };
      measure();
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom bottom",
        invalidateOnRefresh: true,
        onRefresh: (self) => {
          measure();
          place(self.progress);
        },
        onUpdate: (self) => place(self.progress),
      });
      place(st.progress);
      return () => {
        st.kill();
        cards.forEach((c) => {
          c.style.transform = "";
          c.style.zIndex = "";
          c.style.opacity = "";
          c.style.filter = "";
        });
      };
    },
    { scope: root }
  );

  const game = GAMES[front];
  const m = meta[game.slug] ?? ({} as Meta);
  const detail = [m.year, ...(m.genres ?? [])].filter(Boolean).join(" · ");
  return (
    <div ref={root} className="relative h-[320vh]">
      <div className="sticky top-0 grid h-svh content-center gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center lg:gap-12">
        <div className="relative h-[min(50svh,420px)] overflow-hidden perspective-[1400px] [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)] lg:h-[min(62svh,520px)]">
          <ul ref={ring} aria-label="Games" className="absolute inset-0 transform-3d">
            {GAMES.map((g, i) => {
              const gm = meta[g.slug] ?? ({} as Meta);
              return (
                <li
                  key={g.slug}
                  className="pointer-events-none absolute inset-0 flex justify-center will-change-transform"
                >
                  <a
                    href={gm.url ?? undefined}
                    target={gm.url ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    aria-current={i === front ? "true" : undefined}
                    className={cn(
                      "pointer-events-auto relative block aspect-2/3 h-full overflow-hidden rounded-xl border border-hairline bg-core transition-[border-color,box-shadow] duration-300",
                      i === front && "border-ember-line shadow-[0_0_40px_rgba(240,24,46,0.25)]"
                    )}
                  >
                    <Cover m={gm} title={g.title} onReady={noop} />
                    <span className="sr-only">{g.title}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <div aria-live="polite" className="min-w-0 px-1">
          <p className="font-mono text-[12px] text-ink-faint">
            <span className="text-ember-text">{String(front + 1).padStart(2, "0")}</span> /{" "}
            {String(GAMES.length).padStart(2, "0")}
            {game.status ? <span> · {game.status}</span> : null}
          </p>
          <h3 className="mt-2 font-headline text-[clamp(1.6rem,3.4vw,3rem)] leading-[1.02] font-bold tracking-[-0.03em] text-ink">
            {game.title}
          </h3>
          {detail ? <p className="mt-2 font-mono text-[12px] text-ember-text">{detail}</p> : null}
          <p className="mt-3 max-w-[44ch] font-body text-[15px] leading-relaxed text-ink-muted sm:text-[17px]">
            {game.note}
          </p>
          <p className="mt-3 font-mono text-[11px] text-ink-faint">{game.platforms.join(" · ")}</p>
        </div>
      </div>
    </div>
  );
}

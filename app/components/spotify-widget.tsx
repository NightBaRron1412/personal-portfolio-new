"use client";

import { useEffect, useRef, useState } from "react";
import { Music } from "lucide-react";
import { cn } from "@/lib/utils";

type SpotifyData = {
  isPlaying: boolean;
  notConfigured?: boolean;
  unavailable?: boolean;
  title?: string;
  artist?: string;
  album?: string;
  albumArt?: string;
  songUrl?: string;
  progress?: number;
  duration?: number;
};

/** Compact floating now-playing widget pinned to the bottom-left. Fixed width
 *  so it doesn't jump as songs change; the title scrolls when it overflows. */
export function SpotifyWidget() {
  const [data, setData] = useState<SpotifyData | null>(null);
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  // title overflow → marquee
  const titleRef = useRef<HTMLParagraphElement>(null);
  const [shift, setShift] = useState(0);

  useEffect(() => {
    let alive = true;
    let pending = false;
    const load = () => {
      if (document.hidden || pending) return;
      pending = true;
      return fetch("/api/spotify", { cache: "no-store", signal: AbortSignal.timeout(25000) })
        .then((r) => r.ok ? r.json() : Promise.reject(new Error("Spotify unavailable")))
        .then((json: SpotifyData) => {
          if (!alive) return;
          if (json?.notConfigured) {
            setReady(false);
            setUnavailable(false);
            return;
          }
          if (!json?.title && !json?.albumArt) {
            setUnavailable(true);
            setData(previous => previous ? { ...previous, isPlaying: false } : null);
            return;
          }
          setUnavailable(false);
          setData(json);
          setProgress(json.progress ?? 0);
          setDuration(json.duration ?? 0);
          setReady(true);
        })
        .catch(() => {
          if (!alive) return;
          setUnavailable(true);
          setData(previous => previous ? { ...previous, isPlaying: false } : null);
        })
        .finally(() => { pending = false; });
    };
    document.addEventListener("visibilitychange", load);
    load();
    const poll = setInterval(load, 20000);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", load);
      clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    if (!data?.isPlaying) return;
    const id = setInterval(() => {
      setProgress((p) => (duration ? Math.min(p + 1000, duration) : p));
    }, 1000);
    return () => clearInterval(id);
  }, [data?.isPlaying, duration]);

  // measure title overflow whenever the track changes → drive the marquee
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      const overflow = el.scrollWidth - el.clientWidth;
      setShift(overflow > 4 ? -(overflow + 8) : 0);
    });
    return () => cancelAnimationFrame(raf);
  }, [data?.title]);

  if (!data) return unavailable ? (
    <aside aria-label="Spotify status" className="spotify-widget fixed bottom-4 left-4 z-40 hidden w-[230px] sm:flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-secondary p-3 shadow-soft">
      <Music className="h-5 w-5 shrink-0 text-accent" aria-hidden />
      <div><p className="text-xs font-medium text-text-primary">Spotify</p><p className="mt-0.5 text-[11px] text-text-secondary">Listening activity unavailable</p></div>
    </aside>
  ) : null;
  const pct = duration ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div
      role="complementary"
      aria-label="Now playing on Spotify"
      className="spotify-widget fixed bottom-4 left-4 z-40 w-auto sm:w-[230px]"
      style={{ transform: ready ? "translateY(0)" : "translateY(160%)", opacity: ready ? 1 : 0 }}
    >
      <a
        href={data.songUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-secondary p-1.5 shadow-soft transition-colors hover:border-accent/40 sm:p-2 sm:pr-3"
      >
        {/* album art */}
        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-border-subtle">
          {data.albumArt ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.albumArt} alt={data.album ?? ""} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-bg-elevated">
              <Music className="h-4 w-4 text-text-faint" />
            </div>
          )}
        </div>

        {/* info: phones keep just the cover, so the card never sits over the text */}
        <div className="min-w-0 flex-1 max-sm:sr-only">
          <div className="flex items-center gap-1.5">
            {data.isPlaying ? (
              <span className="eq" aria-hidden>
                <span />
                <span />
                <span />
              </span>
            ) : (
              <span className="h-1 w-1 rounded-full bg-text-faint" />
            )}
            <span className="mono text-[11px] text-accent">
              {data.isPlaying ? "Playing" : "Last played"}
            </span>
          </div>
          <div className="overflow-hidden">
            <p
              ref={titleRef}
              className={cn(
                "whitespace-nowrap text-xs font-semibold text-text-primary transition-colors group-hover:text-accent",
                shift < 0 && "spotify-title-scroll"
              )}
              style={shift < 0 ? ({ "--mq-shift": `${shift}px` } as React.CSSProperties) : undefined}
            >
              {data.title}
            </p>
          </div>
          <p className="truncate text-[10px] text-text-secondary">{data.artist}</p>
          {data.isPlaying ? (
            <div className="mt-1.5 h-[2px] w-full overflow-hidden rounded-full bg-bg-elevated">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear"
                style={{ width: `${pct}%` }}
              />
            </div>
          ) : null}
        </div>
      </a>
    </div>
  );
}

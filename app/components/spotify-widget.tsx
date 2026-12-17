"use client";

import { useEffect, useRef, useState } from "react";
import { Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDocksHidden } from "./ds/use-docks";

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
  const [open, setOpen] = useState(false);
  const docksHidden = useDocksHidden();

  useEffect(() => {
    let alive = true;
    let pending = false;
    const load = () => {
      if (document.hidden || pending) return;
      pending = true;
      return fetch("/api/spotify", { cache: "no-store", signal: AbortSignal.timeout(25000) })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Spotify unavailable"))))
        .then((json: SpotifyData) => {
          if (!alive) return;
          if (json?.notConfigured) {
            setReady(false);
            setUnavailable(false);
            return;
          }
          if (!json?.title && !json?.albumArt) {
            setUnavailable(true);
            setData((previous) => (previous ? { ...previous, isPlaying: false } : null));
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
          setData((previous) => (previous ? { ...previous, isPlaying: false } : null));
        })
        .finally(() => {
          pending = false;
        });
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

  if (!data)
    return unavailable ? (
      <aside
        aria-label="Spotify status"
        className={cn(
          "spotify-widget fixed bottom-4 left-4 z-40 hidden w-[230px] items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-secondary p-3 shadow-soft transition-[opacity,transform] duration-500 min-[1680px]:flex",
          docksHidden && "pointer-events-none translate-y-4 opacity-0"
        )}
      >
        <Music className="h-5 w-5 shrink-0 text-accent" aria-hidden />
        <div>
          <p className="text-xs font-medium text-text-primary">Spotify</p>
          <p className="mt-0.5 text-[11px] text-text-secondary">Listening activity unavailable</p>
        </div>
      </aside>
    ) : null;
  const pct = duration ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div
      role="complementary"
      aria-label="Now playing on Spotify"
      className={cn(
        "spotify-widget fixed bottom-4 left-4 z-40 w-auto transition-[opacity,transform] duration-500 min-[1680px]:w-[230px]",
        (!ready || docksHidden) && "pointer-events-none"
      )}
      style={{
        transform: ready && !docksHidden ? "translateY(0)" : "translateY(160%)",
        opacity: ready && !docksHidden ? 1 : 0,
      }}
    >
      {/* up to 1680px wide (where the side gutter is too narrow for the card): a
          record with a progress ring; tap to see the track */}
      <div className="flex items-center gap-2 min-[1680px]:hidden">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`Spotify, ${data.isPlaying ? "Playing" : "Last played"}: ${data.title} by ${data.artist}`}
          className="spotify-disc relative grid size-12 shrink-0 place-items-center rounded-full bg-obsidian p-1 focus-visible:outline-2 focus-visible:outline-ember"
        >
          <svg
            viewBox="0 0 56 56"
            className="absolute inset-0 h-full w-full -rotate-90"
            aria-hidden
          >
            <circle
              cx="28"
              cy="28"
              r="26.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-border-subtle"
            />
            <circle
              cx="28"
              cy="28"
              r="26.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              pathLength={100}
              strokeDasharray={`${data.isPlaying ? pct : 100} 100`}
              className="text-accent transition-[stroke-dasharray] duration-1000 ease-linear"
            />
          </svg>
          <span className="spotify-grooves grid size-full place-items-center rounded-full">
            <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-6 rounded-full bg-black text-white">
              <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
            </svg>
          </span>
        </button>
        {open ? (
          <a
            href={data.songUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 max-w-[62vw] rounded-xl border border-border-subtle bg-bg-secondary px-3 py-2 shadow-soft"
          >
            <span className="mono block text-[11px] text-accent">
              {data.isPlaying ? "Playing" : "Last played"}
            </span>
            <span className="block truncate text-sm font-semibold text-text-primary">
              {data.title}
            </span>
            <span className="block truncate text-xs text-text-secondary">{data.artist}</span>
          </a>
        ) : null}
      </div>

      <a
        href={data.songUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group hidden items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-secondary p-2 pr-3 shadow-soft transition-colors hover:border-accent/40 min-[1680px]:flex"
      >
        {/* album art */}
        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-border-subtle">
          {data.albumArt ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.albumArt}
              alt={data.album ?? ""}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-bg-elevated">
              <Music className="h-4 w-4 text-text-faint" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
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
              style={
                shift < 0 ? ({ "--mq-shift": `${shift}px` } as React.CSSProperties) : undefined
              }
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

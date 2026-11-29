"use client";

import { useEffect, useState } from "react";

type Track = { isPlaying: boolean; title?: string; artist?: string; songUrl?: string };

/** One honest line from Spotify. Renders nothing if the API is unconfigured or down. */
export function LastPlayed() {
  const [t, setT] = useState<Track | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/spotify", { cache: "no-store", signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.title && setT(j))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  if (!t) return null;
  return (
    <p className="settle mt-8 border-t border-rule pt-4 text-[15px] text-ink-2">
      <span className="label mr-2 text-ink">{t.isPlaying ? "On Spotify now" : "Last played"}</span>{" "}
      {t.songUrl ? (
        <a href={t.songUrl} target="_blank" rel="noopener noreferrer" className="link">
          {t.title}
        </a>
      ) : (
        t.title
      )}
      {t.artist ? <span className="text-ink-3"> · {t.artist}</span> : null}
    </p>
  );
}

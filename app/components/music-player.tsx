"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Background music via the Web Audio API (not an <audio> element) so iOS does
 * NOT surface the loop in Now Playing / the Dynamic Island, and it won't hijack
 * the user's real music app.
 *
 * It starts only from this button (or the Konami arcade egg), never from a
 * click elsewhere on the page. iOS unlock is finicky: resume() must run
 * synchronously in the button's gesture AND a source node must start inside it
 * (resume alone reports "running" but stays muted), so play() does both.
 * Playback pauses when backgrounded and resumes on return if it was playing.
 */
const SRC = "/audio/senya.mp3";
const LS_KEY = "music-on";

// localStorage throws when the browser blocks site data; never let that crash the page.
const saved = () => {
  try {
    return localStorage.getItem(LS_KEY);
  } catch {
    return null;
  }
};
const save = (v: "true" | "false") => {
  try {
    localStorage.setItem(LS_KEY, v);
  } catch {
    // storage blocked: preference just isn't remembered
  }
};

export function MusicPlayer({ className }: { className?: string }) {
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const bufRef = useRef<AudioBuffer | null>(null);
  const loadRef = useRef<Promise<void> | null>(null);
  const startedRef = useRef(false);
  const wantRef = useRef(false);
  const aliveRef = useRef(true);

  const [available, setAvailable] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [mounted, setMounted] = useState(false);

  const buildGraph = useCallback((): AudioContext | null => {
    if (ctxRef.current) return ctxRef.current;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    const gain = ctx.createGain();
    gain.gain.value = 0.32;
    gain.connect(ctx.destination);
    ctxRef.current = ctx;
    gainRef.current = gain;
    return ctx;
  }, []);

  const startSource = useCallback(() => {
    const ctx = ctxRef.current;
    const gain = gainRef.current;
    const buf = bufRef.current;
    if (!ctx || !gain || !buf || startedRef.current) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gain);
    src.start();
    startedRef.current = true;
  }, []);

  const loadBuffer = useCallback(() => {
    if (bufRef.current || !ctxRef.current) return;
    if (!loadRef.current) {
      loadRef.current = fetch(SRC)
        .then((r) => r.arrayBuffer())
        .then((ab) => ctxRef.current!.decodeAudioData(ab))
        .then((buf) => {
          bufRef.current = buf;
          // If the button already unlocked + resumed the context, start the loop now.
          if (
            aliveRef.current &&
            wantRef.current &&
            ctxRef.current?.state === "running"
          ) {
            startSource();
            setPlaying(true);
          }
        })
        .catch(() => {});
    }
  }, [startSource]);

  // Called from the button (and the arcade egg). Safe to call repeatedly.
  const play = useCallback(() => {
    const ctx = buildGraph();
    if (!ctx) return;
    wantRef.current = true;
    // iOS unlock: start a 1-sample silent buffer *inside the gesture*.
    if (!startedRef.current) {
      try {
        const s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        s.connect(ctx.destination);
        s.start(0);
      } catch {
        /* ignore */
      }
    }
    if (bufRef.current) startSource();
    else loadBuffer();
    ctx
      .resume()
      .then(() => {
        const running = ctx.state === "running";
        if (aliveRef.current) setPlaying(running && startedRef.current);
      })
      .catch(() => {});
  }, [buildGraph, startSource, loadBuffer]);

  const pause = useCallback(() => {
    wantRef.current = false;
    const ctx = ctxRef.current;
    if (ctx && ctx.state === "running") void ctx.suspend().catch(() => {});
    setPlaying(false);
  }, []);

  useEffect(() => {
    setMounted(true);
    aliveRef.current = true;
    let wasPlaying = false;

    const onArcade = () => {
      save("true"); // Konami easter egg starts it
      play();
    };
    const onVisibility = () => {
      const ctx = ctxRef.current;
      if (document.hidden) {
        if (ctx && ctx.state === "running") {
          wasPlaying = true;
          void ctx.suspend().catch(() => {});
          setPlaying(false);
        }
      } else if (wasPlaying) {
        wasPlaying = false;
        if (saved() !== "false") play();
      }
    };

    window.addEventListener("arcade-music", onArcade);
    document.addEventListener("visibilitychange", onVisibility);
    // Music plays only when the visitor presses this button (or the Konami
    // arcade egg asks for it). It never starts from a click elsewhere on the page.

    // Confirm the track exists (hide control if not) and preload + decode it.
    fetch(SRC, { method: "HEAD" })
      .then((res) => {
        if (!aliveRef.current) return;
        if (!res.ok) {
          setAvailable(false);
          return;
        }
        buildGraph();
        loadBuffer();
      })
      .catch(() => {
        if (aliveRef.current) setAvailable(false);
      });

    return () => {
      aliveRef.current = false;
      window.removeEventListener("arcade-music", onArcade);
      document.removeEventListener("visibilitychange", onVisibility);
      const ctx = ctxRef.current;
      ctxRef.current = null;
      if (ctx) void ctx.close().catch(() => {});
    };
  }, [play, buildGraph, loadBuffer]);

  const toggle = () => {
    if (playing) {
      pause();
      save("false");
    } else {
      save("true");
      play();
    }
  };

  if (!available) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={mounted ? (playing ? "Mute music" : "Play music") : "Toggle music"}
      aria-pressed={mounted ? playing : undefined}
      title={mounted ? (playing ? "Mute music" : "Play music") : undefined}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-text-secondary transition-colors hover:border-accent hover:text-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-accent",
        playing && "border-accent/40 text-accent",
        className
      )}
    >
      {playing ? (
        <Volume2 className="h-[18px] w-[18px]" />
      ) : (
        <VolumeX className="h-[18px] w-[18px]" />
      )}
    </button>
  );
}

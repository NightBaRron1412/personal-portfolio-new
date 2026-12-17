"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Background music via the Web Audio API (not an <audio> element) so iOS does
 * NOT surface the loop in Now Playing / the Dynamic Island, and it won't hijack
 * the user's real music app.
 *
 * iOS unlock is finicky: resume() must run synchronously in a gesture AND a
 * source node must actually start inside a gesture (resume alone reports
 * "running" but stays muted). A scroll fires pointer events but does NOT count
 * as an activation, so we must NOT consume a one-shot listener on it. Instead we
 * keep the gesture listeners attached and re-attempt on every gesture until the
 * loop is genuinely running, then detach. Scrolling can't unlock; the next real
 * tap will. Playback pauses when backgrounded; the on/off choice persists.
 */
const SRC = "/audio/senya.mp3";
const LS_KEY = "music-on";
// No keydown (a screen reader's first Tab would start audio) and no touchend (fires on scroll).
// Mobile Safari can suppress clicks on a noninteractive part of the sky.
// Native scrolling cancels the pointer before pointerup.
const GESTURES = ["pointerup", "click"] as const;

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
  const detachRef = useRef<() => void>(() => {});

  const [available, setAvailable] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const doc = document.documentElement;
    if (mounted && available && !startedRef.current && saved() !== "false") {
      doc.setAttribute("data-sound-invite", "");
    }
    // Keep the speaker available beyond the opening scene.
    const away = () => {
      if (window.scrollY > window.innerHeight * 0.5) {
        doc.removeAttribute("data-sound-invite");
        window.removeEventListener("scroll", away);
      }
    };
    window.addEventListener("scroll", away, { passive: true });
    away();
    return () => {
      window.removeEventListener("scroll", away);
      doc.removeAttribute("data-sound-invite");
    };
  }, [mounted, available, playing]);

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
      setFailed(false);
      setPending(true);
      loadRef.current = fetch(SRC)
        .then((r) => {
          if (!r.ok) throw new Error("Sound unavailable");
          return r.arrayBuffer();
        })
        .then((ab) => ctxRef.current!.decodeAudioData(ab))
        .then((buf) => {
          bufRef.current = buf;
          // If a prior gesture already unlocked + resumed the context, start the
          // real loop now and we're done autostarting.
          if (
            aliveRef.current &&
            wantRef.current &&
            ctxRef.current?.state === "running"
          ) {
            startSource();
            setPlaying(true);
            detachRef.current();
          }
        })
        .catch(() => {
          loadRef.current = null;
          wantRef.current = false;
          if (aliveRef.current) setFailed(true);
        })
        .finally(() => {
          if (aliveRef.current) setPending(false);
        });
    }
  }, [startSource]);

  // Called from each gesture (and the button). Safe to call repeatedly.
  const play = useCallback(() => {
    const ctx = buildGraph();
    if (!ctx) return;
    wantRef.current = true;
    // iOS unlock: start a 1-sample silent buffer *inside the gesture*. Repeat on
    // every gesture until the real loop runs — a scroll won't unlock, a tap will.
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
    if (loadRef.current && !bufRef.current) setPending(true);
    if (bufRef.current) startSource();
    else loadBuffer();
    ctx
      .resume()
      .then(() => {
        const running = ctx.state === "running";
        if (aliveRef.current) setPlaying(running && startedRef.current);
        if (running && startedRef.current) detachRef.current(); // autostart done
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

    const onGesture = (event: MouseEvent) => {
      // A scroll, keyboard action or explicit mute must never start the track.
      if (event.target instanceof Element && event.target.closest("[data-music], [data-sound-start]")) return;
      if (event.type === "pointerup") {
        const pointer = event as PointerEvent;
        if (pointer.pointerType !== "touch" || !pointer.isPrimary) return;
      } else if (!event.detail || wantRef.current) return;
      play();
    };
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

    const detach = () => GESTURES.forEach((ev) => window.removeEventListener(ev, onGesture));
    const arm = () => GESTURES.forEach((ev) => window.addEventListener(ev, onGesture));
    detachRef.current = detach;

    window.addEventListener("arcade-music", onArcade);
    document.addEventListener("visibilitychange", onVisibility);
    // Unlock synchronously on the first tap. Delay the 2 MB download and
    // decoded audio buffer until then, keeping initial paint free of audio work.
    if (!(window.AudioContext || "webkitAudioContext" in window)) setAvailable(false);
    else if (saved() !== "false") arm();

    return () => {
      aliveRef.current = false;
      detach();
      window.removeEventListener("arcade-music", onArcade);
      document.removeEventListener("visibilitychange", onVisibility);
      const ctx = ctxRef.current;
      ctxRef.current = null;
      if (ctx) void ctx.close().catch(() => {});
    };
  }, [play]);

  const toggle = () => {
    if (playing || pending) {
      detachRef.current();
      pause();
      setPending(false);
      save("false");
      document.documentElement.removeAttribute("data-sound-invite");
    } else {
      save("true");
      play();
    }
  };

  if (!available) return null;
  const label = !mounted ? "Toggle music" : pending ? "Cancel music" : playing ? "Mute music" : "Play sound";

  return (
    <button
      type="button"
      data-music
      onClick={toggle}
      aria-label={label}
      aria-pressed={mounted ? playing : undefined}
      title={mounted ? label : undefined}
      className={cn(
        "relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-text-secondary transition-colors hover:border-accent hover:text-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-accent",
        playing && "border-accent/40 text-accent",
        className
      )}
    >
      {playing ? (
        <Volume2 className="h-[18px] w-[18px]" />
      ) : (
        <VolumeX className="h-[18px] w-[18px]" />
      )}
      <span className="ap-sound-reminder" data-sound-start aria-hidden>
        <svg viewBox="0 0 38 24" width="38" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M1 12h3m4-3v6m4-10v14m4-17v20m4-14v8m4-11v14m4-9v4m4-2h5" />
        </svg>
        {failed ? "Retry music" : pending ? "Loading music" : (
          <span><span className="ap-sound-touch">Tap</span><span className="ap-sound-mouse">Click</span> for music</span>
        )}
      </span>
    </button>
  );
}

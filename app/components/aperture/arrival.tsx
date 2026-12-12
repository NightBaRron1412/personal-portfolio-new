"use client";

import { useEffect, useRef } from "react";
import { gsap, SplitText } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";
import { useMotionGSAP } from "../ds/use-motion";
import { BloodMoon } from "./blood-moon";
import { SkyCrows } from "./crows";

/**
 * Where the dive lands. The hero flies through the pupil, where the blood moon
 * forms out of glyphs; it resolves here into the real moon behind one
 * statement, with embers drifting up past it and crows crossing it. The statement develops word by word with the scroll, so it
 * reads at the reader's pace and cannot be skipped.
 */
export function Arrival() {
  const root = useRef<HTMLElement>(null);
  const moon = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  const sub = useRef<HTMLParagraphElement>(null);
  const sign = useRef<HTMLParagraphElement>(null);
  const embers = useRef<HTMLCanvasElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();

  useMotionGSAP(
    ({ reduced }) => {
      if (reduced || !root.current) return;
      const words = [line.current, sub.current]
        .filter((el): el is HTMLParagraphElement => Boolean(el))
        .map((el) => SplitText.create(el, { type: "words", wordsClass: "inline-block" }));
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: root.current, start: "top 85%", end: "bottom 75%", scrub: 0.6 },
      });
      // the moon arrives from the hero's dive (fixed, placed by the hero); here
      // it only drifts up and sinks into the dark as the statement takes over
      const drift = gsap.fromTo(
        moon.current,
        { yPercent: 0, scale: 1, autoAlpha: 1 },
        {
          yPercent: -38,
          scale: 0.82,
          autoAlpha: 0,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top 20%", end: "bottom top", scrub: 0.4 },
        }
      );
      tl.fromTo(
        words[0]?.words ?? [],
        { autoAlpha: 0.08, yPercent: 40, filter: "blur(8px)" },
        {
          autoAlpha: 1,
          yPercent: 0,
          filter: "blur(0px)",
          duration: 0.3,
          stagger: 0.06,
          ease: "power2.out",
        },
        0.12
      )
        .fromTo(
          words[1]?.words ?? [],
          { autoAlpha: 0.08, filter: "blur(6px)" },
          { autoAlpha: 1, filter: "blur(0px)", duration: 0.2, stagger: 0.025 },
          0.42
        )
        .fromTo(
          sign.current,
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.15 },
          0.75
        );
      return () => {
        drift.scrollTrigger?.kill();
        drift.kill();
        tl.scrollTrigger?.kill();
        tl.kill();
        words.forEach((w) => w.revert());
      };
    },
    { scope: root }
  );

  // embers: a few crimson sparks drifting up past the moon, only while on screen
  useEffect(() => {
    const cv = embers.current;
    const el = root.current;
    if (!hydrated || !motionEnabled || !cv || !el) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    type Spark = { x: number; y: number; r: number; v: number; d: number; a: number };
    let sparks: Spark[] = [];
    const spawn = (anywhere: boolean): Spark => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      r: 0.6 + Math.random() * 1.8,
      v: 0.25 + Math.random() * 0.7,
      d: Math.random() * Math.PI * 2,
      a: 0.35 + Math.random() * 0.6,
    });
    const size = () => {
      const r = el.getBoundingClientRect();
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = w < 640 ? 46 : 90;
      sparks = Array.from({ length: n }, () => spawn(true));
    };
    size();
    let raf = 0;
    let visible = false;
    const frame = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of sparks) {
        s.y -= s.v;
        s.x += Math.sin(t / 900 + s.d) * 0.35;
        if (s.y < -10) Object.assign(s, spawn(false));
        const fade = Math.min(1, s.y / (h * 0.35));
        ctx.globalAlpha = s.a * fade * (0.6 + 0.4 * Math.sin(t / 240 + s.d * 3));
        ctx.fillStyle = s.r > 1.6 ? "#ff6a52" : "#f0283c";
        ctx.shadowColor = "#f0283c";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [hydrated, motionEnabled]);

  return (
    <section
      ref={root}
      aria-label="Introduction"
      className="relative mx-[calc(50%-50vw)] grid min-h-[115svh] place-items-center overflow-hidden px-5 py-24 text-center"
    >
      {/* the moon the dive resolves into: fixed where the hero's glyph moon was */}
      {hydrated && motionEnabled ? (
        <div
          aria-hidden
          className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
          style={{
            left: "var(--ap-moon-x, 50vw)",
            top: "var(--ap-moon-y, 48vh)",
            width: "var(--ap-moon-d, 80vw)",
            height: "var(--ap-moon-d, 80vw)",
            opacity: "var(--ap-moon-o, 0)",
          }}
        >
          <div ref={moon} className="absolute inset-0">
            <BloodMoon className="absolute inset-0" />
          </div>
        </div>
      ) : null}
      {/* the sky layers fade out at both edges, so the section has no seams */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_62%,transparent)]"
      >
        {hydrated && motionEnabled ? null : (
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 size-[min(120vw,820px)] -translate-x-1/2 -translate-y-[58%]"
          >
            <BloodMoon className="absolute inset-0 opacity-80" />
          </div>
        )}
        <div aria-hidden className="ap-mist ap-mist-a opacity-40" />
        <canvas
          ref={embers}
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        {hydrated && motionEnabled ? (
          <SkyCrows className="pointer-events-none absolute inset-0 opacity-70" />
        ) : null}
      </div>

      <div className="relative max-w-4xl">
        <p
          ref={line}
          className="font-headline text-[clamp(2.5rem,7.5vw,5.75rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-ink [font-stretch:112%] [text-shadow:0_6px_50px_rgba(0,0,0,0.8)]"
        >
          Correctness, speed and <span className="text-ember">hardware.</span>
        </p>
        <p
          ref={sub}
          className="mx-auto mt-6 max-w-[34ch] font-headline text-[clamp(1.15rem,2.2vw,1.6rem)] leading-snug font-semibold tracking-[-0.01em] text-ink-muted [text-shadow:0_4px_30px_rgba(0,0,0,0.9)]"
        >
          I like problems where the answer has to be measured, not guessed.
        </p>
        <p ref={sign} className="mt-8 font-mono text-[12px] text-ink-faint">
          Amir Shetaia · Toronto
        </p>
      </div>
    </section>
  );
}

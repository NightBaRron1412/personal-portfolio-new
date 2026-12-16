"use client";

import { useEffect, useRef } from "react";
import { canvasDpr } from "@/lib/canvas-dpr";
import { gsap, SplitText } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";
import { useMotionGSAP } from "../ds/use-motion";
import { BloodMoon } from "./blood-moon";
import { SkyCrows } from "./crows";

/** The moon's center on screen: where the hero's dive left it, else where the dive aims (48% down). */
const moonY = () => {
  const v = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--ap-moon-y")
  );
  return Number.isFinite(v) && v > 0 ? v : window.innerHeight * 0.48;
};

/**
 * Where the dive lands. The hero flies through the pupil, where the blood moon
 * forms out of glyphs; it resolves here into the real moon behind one quote,
 * with embers drifting up past it and crows crossing it. The quote develops
 * word by word with the scroll, so it reads at the reader's pace and cannot be
 * skipped, and it is fully developed by the time it reaches the middle of the
 * moon. Then the moon sails up and shrinks into the far moon of the sky behind
 * the rest of the page, so only one moon is ever on screen.
 */
export function Arrival() {
  const root = useRef<HTMLElement>(null);
  const moon = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  const cite = useRef<HTMLElement>(null);
  const sub = useRef<HTMLParagraphElement>(null);
  const sign = useRef<HTMLParagraphElement>(null);
  const embers = useRef<HTMLCanvasElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();

  useMotionGSAP(
    ({ reduced }) => {
      if (reduced || !root.current || !line.current) return;
      const docEl = document.documentElement;
      const words = [line.current, sub.current]
        .filter((el): el is HTMLParagraphElement => Boolean(el))
        .map((el) =>
          SplitText.create(el, { type: "words", wordsClass: "inline-block", aria: "none" })
        );
      // the quote develops as it rises, and is whole once its middle reaches the
      // middle of the moon (a little before, so the scrub's catch-up never lags past it)
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: line.current,
          start: "top 96%",
          end: () => `center ${Math.round(moonY() + window.innerHeight * 0.06)}px`,
          scrub: 0.3,
          invalidateOnRefresh: true,
        },
      });
      tl.fromTo(
        words[0]?.words ?? [],
        { autoAlpha: 0.08, yPercent: 40, filter: "blur(8px)" },
        {
          autoAlpha: 1,
          yPercent: 0,
          filter: "blur(0px)",
          duration: 0.2,
          stagger: 0.03,
          ease: "power2.out",
        },
        0
      )
        .fromTo(cite.current, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.08 }, 0.42)
        .fromTo(
          words[1]?.words ?? [],
          { autoAlpha: 0.08, filter: "blur(6px)" },
          { autoAlpha: 1, filter: "blur(0px)", duration: 0.12, stagger: 0.012 },
          0.48
        )
        .fromTo(sign.current, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.08 }, 0.72)
        // a beat of stillness: everything is whole a little before the end
        .set({}, {}, 1);

      // the morph: once the quote is whole, the moon sails up into the far moon
      // of the sky layer (GenjutsuWorld) and hands over to it, so there is only
      // ever one moon. The sky's moon stays hidden (--ap-world-moon) until then.
      const far = () => document.querySelector<HTMLElement>(".ap-world-moon");
      const box = () => moon.current?.parentElement?.getBoundingClientRect();
      const to = () => {
        const a = box();
        const b = far()?.getBoundingClientRect();
        if (!a || !b || !a.width) return { x: 0, y: 0, s: 1 };
        return {
          x: b.left + b.width / 2 - (a.left + a.width / 2),
          y: b.top + b.height / 2 - (a.top + a.height / 2),
          s: b.width / a.width,
        };
      };
      const hand = { w: 0 };
      const setFar = () => docEl.style.setProperty("--ap-world-moon", hand.w.toFixed(3));
      setFar();
      const morph = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: line.current,
          start: () => `center ${Math.round(moonY() + window.innerHeight * 0.06)}px`,
          endTrigger: root.current,
          end: "bottom 35%",
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });
      morph
        .fromTo(
          moon.current,
          { x: 0, y: 0, scale: 1 },
          {
            x: () => to().x,
            y: () => to().y,
            scale: () => to().s,
            duration: 0.86,
            ease: "power2.inOut",
          },
          0
        )
        // dim to the far moon's own brightness on the way, then cross-fade into it
        .fromTo(moon.current, { autoAlpha: 1 }, { autoAlpha: 0.2, duration: 0.86 }, 0)
        .to(moon.current, { autoAlpha: 0, duration: 0.14 }, 0.86)
        .to(hand, { w: 1, duration: 0.14, onUpdate: setFar }, 0.86);
      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
        morph.scrollTrigger?.kill();
        morph.kill();
        words.forEach((w) => w.revert());
        docEl.style.removeProperty("--ap-world-moon");
      };
    },
    { scope: root }
  );

  // reduced motion: the moon sits still in this section, so the sky's far moon
  // waits until the section has gone by
  useEffect(() => {
    const el = root.current;
    if (!hydrated || motionEnabled || !el) return;
    const docEl = document.documentElement;
    const io = new IntersectionObserver(([e]) =>
      docEl.style.setProperty("--ap-world-moon", e.isIntersecting ? "0" : "1")
    );
    io.observe(el);
    return () => {
      io.disconnect();
      docEl.style.removeProperty("--ap-world-moon");
    };
  }, [hydrated, motionEnabled]);

  // embers: a few crimson sparks drifting up past the moon, only while on screen
  useEffect(() => {
    const cv = embers.current;
    const el = root.current;
    if (!hydrated || !motionEnabled || !cv || !el) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = canvasDpr();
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

      <div className="relative max-w-5xl">
        <figure>
          <blockquote>
            <p
              ref={line}
              className="font-headline text-[clamp(2.1rem,6vw,5rem)] leading-[1] font-extrabold tracking-[-0.04em] text-balance text-ink [font-stretch:112%] [text-shadow:0_6px_50px_rgba(0,0,0,0.8)]"
            >
              People who are really serious about software should make their own{" "}
              <span className="text-ember">hardware.</span>
            </p>
          </blockquote>
          <figcaption
            ref={cite}
            className="mt-6 font-mono text-[13px] tracking-[0.08em] text-ink-muted uppercase [text-shadow:0_4px_30px_rgba(0,0,0,0.9)]"
          >
            Alan Kay
          </figcaption>
        </figure>
        <p
          ref={sub}
          className="mx-auto mt-10 max-w-[36ch] font-headline text-[clamp(1.15rem,2.2vw,1.6rem)] leading-snug font-semibold tracking-[-0.01em] text-ink-muted [text-shadow:0_4px_30px_rgba(0,0,0,0.9)]"
        >
          So I work where the two meet: the GPU drivers between your code and the silicon.
        </p>
        <p ref={sign} className="mt-8 font-mono text-[12px] text-ink-faint">
          Amir Shetaia · Toronto
        </p>
      </div>
    </section>
  );
}

"use client";

import Image from "next/image";
import { Fragment, useRef } from "react";
import { profile } from "@/data/profile";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";
import { drawCrow, loadCrowAtlas, type Crow } from "./crow-engine";
import { storyEnd } from "./seams";

const PEOPLE = profile.testimonials;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * References as Itachi's crow clone. One voice at a time, full screen: each
 * word of the quote turns crimson as it is read, then every word collapses
 * into a crow and the flock bursts apart, and the next voice forms out of the
 * dark. With reduced motion (and for screen readers) the references are a
 * plain list with each full note.
 */
export function CrowQuotes() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const cv = canvas.current;
      if (!el || !cv || reduced) return;
      loadCrowAtlas();
      el.dataset.pin = "on";
      const slides = [...el.querySelectorAll<HTMLElement>("[data-slide]")];
      const words = slides.map((s) => [...s.querySelectorAll<HTMLElement>("[data-w]")]);
      const n = slides.length;
      const ctx = cv.getContext("2d");

      const render = (p: number) => {
        const raw = Math.min(n - 0.001, p * n);
        const i = Math.floor(raw);
        const t = raw - i;
        const ws = words[i];
        const read = ss(0.1, 0.6, t) * ws.length;
        const f = i === n - 1 ? 0 : ss(0.66, 1, t);
        const inn = i === 0 ? 1 : ss(0, 0.12, t);
        slides.forEach((s, k) => {
          if (k !== i) {
            s.style.opacity = "0";
            return;
          }
          s.style.opacity = String(inn);
          s.style.filter = inn < 0.99 ? `blur(${(1 - inn) * 14}px)` : "";
          const who = s.querySelector<HTMLElement>("[data-who]");
          if (who) who.style.opacity = String(i === n - 1 ? 1 : 1 - ss(0.74, 0.9, t));
        });
        ws.forEach((w, k) => {
          const d = hash(k * 5 + i) * 0.25;
          const m = ss(d, d + 0.22, f);
          w.style.opacity = String((read > k ? 1 : 0.14) * (1 - m));
          w.style.transform = m > 0 ? `scale(${1 - m * 0.7})` : "";
          w.toggleAttribute("data-on", read > k && read < k + 1.6);
        });

        // the flock: each word becomes a crow that grows, beats its wings and scatters
        if (!ctx) return;
        const r = cv.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = r.width;
        const H = r.height;
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
          cv.width = Math.round(W * dpr);
          cv.height = Math.round(H * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        if (f <= 0) return;
        const q = slides[i].querySelector<HTMLElement>("[data-q]")!.getBoundingClientRect();
        const qcx = q.left - r.left + q.width / 2;
        const qcy = q.top - r.top + q.height * 0.6;
        const scale = Math.min(1, W / 1100 + 0.45);
        ws.forEach((w, k) => {
          const d = hash(k * 5 + i) * 0.25;
          const g = ss(d + 0.06, d + 0.3, f);
          if (g <= 0) return;
          const fly = ss(d + 0.18, 1, f);
          const b = w.getBoundingClientRect();
          const wx = b.left - r.left + b.width / 2;
          const wy = b.top - r.top + b.height / 2;
          const ang = Math.atan2(wy - qcy, wx - qcx) - 0.6 + (hash(k + 3 * i) - 0.5) * 0.8;
          const dist = fly * fly * Math.hypot(W, H) * 0.75;
          const crow: Crow = {
            x: wx + Math.cos(ang) * dist,
            y: wy + Math.sin(ang) * dist * 0.8 - fly * H * 0.25,
            vx: Math.cos(ang),
            vy: Math.sin(ang) * 0.3,
            size: (26 + 12 * hash(k * 9)) * scale * (0.2 + 0.8 * g) * (1 + fly * 0.5),
            depth: 1,
            alpha: 1 - ss(0.85, 1, f),
            phase: t * 60 + k * 1.7,
            hz: 0,
            glide: 0,
            gliding: false,
            modeLeft: 0,
            seed: k,
            age: 0,
          };
          drawCrow(ctx, crow);
        });
      };

      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: storyEnd(el),
        invalidateOnRefresh: true,
        onUpdate: (self) => render(self.progress),
        onRefresh: (self) => render(self.progress),
      });
      render(st.progress);
      return () => {
        st.kill();
        delete el.dataset.pin;
        slides.forEach((s) => {
          s.style.opacity = "";
          s.style.filter = "";
        });
        words.flat().forEach((w) => {
          w.style.opacity = "";
          w.style.transform = "";
          w.removeAttribute("data-on");
        });
        ctx?.clearRect(0, 0, cv.width, cv.height);
      };
    },
    { scope: root }
  );

  return (
    <div ref={root} className="group/cq relative">
      {/* the list: what reduced motion shows, and what screen readers always read */}
      <ul aria-label="References" className="grid gap-10 group-data-[pin=on]/cq:sr-only sm:gap-12">
        {PEOPLE.map((t) => (
          <li
            key={t.name}
            className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-5 sm:grid-cols-[72px_minmax(0,1fr)]"
          >
            <Image
              src={t.avatar}
              alt=""
              width={144}
              height={144}
              className="size-14 rounded-full object-cover grayscale sm:size-[72px]"
            />
            <figure className="min-w-0">
              <blockquote className="font-headline text-[clamp(1.4rem,3vw,2.4rem)] leading-[1.1] font-bold tracking-[-0.03em] text-ink">
                “{t.pull}”
              </blockquote>
              <figcaption className="mt-3 font-mono text-[12px] text-ink-faint sm:text-[13px]">
                <span className="text-ink">{t.name}</span> · {t.title}
              </figcaption>
              <details className="group/full mt-2">
                <summary className="inline-flex min-h-6 cursor-pointer list-none items-center font-mono text-[12px] text-ink-faint transition-colors hover:text-ember-text [&::-webkit-details-marker]:hidden">
                  <span className="group-open/full:hidden">+ full note</span>
                  <span className="hidden group-open/full:inline">− full note</span>
                </summary>
                <p className="mt-2 max-w-[62ch] font-body text-[15px] leading-relaxed text-ink-muted">
                  {t.quote}
                </p>
              </details>
            </figure>
          </li>
        ))}
      </ul>

      {/* the stage: one voice at a time, scroll-driven */}
      <div
        aria-hidden
        className="hidden group-data-[pin=on]/cq:block"
        style={{ height: `calc(${PEOPLE.length} * 80svh + 100svh)` }}
      >
        <div
          data-dive-in
          data-dive-out
          data-portal-sel="[data-slide] img"
          data-portal-pick="last"
          data-portal-round
          className="sticky top-0 h-svh"
        >
          {PEOPLE.map((t, i) => {
            const ws = t.pull.split(" ");
            return (
              <div
                key={t.name}
                data-slide
                className="absolute inset-0 grid content-center gap-6 opacity-0 lg:grid-cols-[minmax(0,200px)_minmax(0,1fr)] lg:items-center lg:gap-16"
              >
                <div data-who className="flex items-center gap-4 lg:block">
                  <Image
                    src={t.avatar}
                    alt=""
                    width={400}
                    height={400}
                    className="size-16 rounded-full object-cover grayscale contrast-[1.08] sm:size-20 lg:size-[200px]"
                  />
                  <div data-dive-fade className="lg:mt-5">
                    <p className="font-headline text-[17px] font-semibold text-ink lg:text-[19px]">
                      {t.name}
                    </p>
                    <p className="mt-1 max-w-[30ch] font-mono text-[11.5px] leading-relaxed text-ink-faint lg:text-[12.5px]">
                      {t.title}
                    </p>
                  </div>
                </div>
                <div data-dive-fade className="min-w-0">
                  <p className="font-mono text-[12px] text-ink-faint">
                    <span className="text-ember-text">{String(i + 1).padStart(2, "0")}</span> /{" "}
                    {String(PEOPLE.length).padStart(2, "0")}
                  </p>
                  <p
                    data-q
                    className="ap-cq-q mt-4 font-headline text-[clamp(2rem,5.4vw,4.75rem)] leading-[1.04] font-bold tracking-[-0.035em] text-ink"
                  >
                    {ws.map((w, k) => (
                      <Fragment key={k}>
                        <span data-w className="inline-block">
                          {k === 0 ? "“" : ""}
                          {w}
                          {k === ws.length - 1 ? "”" : ""}
                        </span>
                        {k < ws.length - 1 ? " " : null}
                      </Fragment>
                    ))}
                  </p>
                </div>
              </div>
            );
          })}
          <canvas data-free
            ref={canvas}
            className="pointer-events-none absolute inset-y-0 left-1/2 block h-full w-screen -translate-x-1/2"
          />
        </div>
      </div>
    </div>
  );
}

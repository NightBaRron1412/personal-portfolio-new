"use client";

import Image from "next/image";
import { Fragment, useRef } from "react";
import { profile } from "@/data/profile";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";
import { drawCrow, wingStroke, loadCrowAtlas, type Crow } from "./crow-engine";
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

      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const who = slides.map((slide) => slide.querySelector<HTMLElement>("[data-who]")!);
      const names = slides.map((slide) => [...slide.querySelectorAll<HTMLElement>("[data-name]")]);
      let W = 0;
      let H = 0;
      // Record word centers and scattering angles on approach and resize.
      const measure = () => {
        const r = cv.getBoundingClientRect();
        W = r.width;
        H = r.height;
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
        ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
        return slides.map((s, i) => {
          const q = s.querySelector<HTMLElement>("[data-q]")!.getBoundingClientRect();
          return words[i].map((word, k) => {
            const b = word.getBoundingClientRect();
            const wx = b.left + b.width / 2;
            const wy = b.top + b.height / 2;
            const angle = Math.atan2(wy - q.top - q.height * 0.6, wx - q.left - q.width / 2);
            return {
              wx: wx - r.left,
              wy: wy - r.top,
              ang: angle - 0.6 + (hash(k + 3 * i) - 0.5) * 0.8,
            };
          });
        });
      };
      let centers: ReturnType<typeof measure> | undefined;
      const render = (p: number) => {
        const raw = p * (n - 0.32);
        const i = Math.min(n - 1, Math.floor(raw));
        const t = raw - i;
        const ws = words[i];
        const read = ss(0, 0.65, t) * ws.length;
        const f = i === n - 1 ? 0 : ss(0.62, 1, t);
        const overlap = ss(0.19, 0.87, f);
        slides.forEach((slide, k) => {
          const alpha = k === i ? 1 : k === i + 1 ? overlap : 0;
          slide.style.opacity = String(alpha);
          if (!alpha) return;
          who[k].style.opacity = String(k === i ? 1 - overlap : 1);
          // The portraits cross, but two names never share the line: the old
          // one is gone before the next is set.
          const named = k === i ? 1 - ss(0, 0.42, overlap) : ss(0.58, 1, overlap);
          names[k].forEach((node) => (node.style.opacity = String(named)));
          words[k].forEach((word, j) => {
            const current = k === i;
            const start = hash(j * 5 + k) * 0.25;
            const scatter = current ? ss(start, start + 0.28, f) : 0;
            const light = current ? ss(j - 1, j + 0.6, read) : 0;
            word.style.opacity = String((0.52 + light * 0.48) * (1 - scatter));
            word.style.transform = scatter ? `scale(${1 - scatter * 0.65})` : "";
            word.toggleAttribute("data-on", current && read > j && read < j + 1.6);
          });
        });
        const positions = centers;
        if (!ctx || !positions) return;
        ctx.clearRect(0, 0, W, H);
        if (!f) return;
        const scale = Math.min(1, W / 1100 + 0.45);
        ws.forEach((w, k) => {
          const d = hash(k * 5 + i) * 0.25;
          const g = ss(d + 0.06, d + 0.3, f);
          if (g <= 0) return;
          const fly = ss(d + 0.18, 1, f);
          const { wx, wy, ang } = positions[i][k];
          const dist = fly * fly * Math.hypot(W, H) * 0.75;
          const crow: Crow = {
            x: wx + Math.cos(ang) * dist + Math.sin(fly * Math.PI) * (hash(k + 4) - 0.5) * W * 0.22,
            y: wy + Math.sin(ang) * dist * 0.8 - fly * H * (0.16 + 0.24 * hash(k + 2)),
            vx: Math.cos(ang),
            vy: Math.sin(ang) * 0.3,
            size:
              (26 + 12 * hash(k * 9)) *
              scale *
              (0.2 + 0.8 * g) *
              (1 + fly * (hash(k + 5) * 1.6 - 0.5)),
            depth: 1,
            alpha: 1 - ss(0.85, 1, f),
            ...wingStroke(fly * 4 + g, k),
            hz: 0,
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
        onRefresh: (self) => {
          if (centers) centers = measure();
          render(self.progress);
        },
      });
      render(st.progress);
      const proximity = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          centers = measure();
          render(st.progress);
        } else {
          centers = undefined;
          cv.width = cv.height = 0;
        }
      }, { rootMargin: "200% 0px" });
      proximity.observe(el);
      return () => {
        proximity.disconnect();
        st.kill();
        delete el.dataset.pin;
        slides.forEach((s) => {
          s.style.opacity = "";
          who[slides.indexOf(s)].style.opacity = "";
          names[slides.indexOf(s)].forEach((node) => (node.style.opacity = ""));
        });
        words.flat().forEach((w) => {
          w.style.opacity = "";
          w.style.transform = "";
          w.removeAttribute("data-on");
        });
        cv.width = cv.height = 0;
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
        style={{ height: `calc(${PEOPLE.length} * 65svh + 80svh)` }}
      >
        <div className="ap-track">
          <div
            data-dive-in
            data-dive-out
            data-portal-sel="[data-slide] img"
            data-portal-pick="last"
            className="sticky top-0 mx-[calc(50%-50vw)] h-lvh px-[calc(50vw-50%)]"
          >
            {/* full-bleed stage (see Games): the cut's mask spans the screen,
                the slides stay on the content column */}
            <div className="relative h-full">
            {PEOPLE.map((t, i) => {
              const ws = t.pull.split(" ");
              return (
                <div
                  key={t.name}
                  data-slide
                  className="absolute inset-0 grid content-center gap-6 opacity-0 lg:grid-cols-[minmax(0,clamp(200px,19vw,300px))_minmax(0,1fr)] lg:items-center lg:gap-[clamp(3rem,5vw,6rem)]"
                >
                  <div data-who className="flex items-center gap-4 lg:block">
                    <Image
                      src={t.avatar}
                      alt=""
                      width={400}
                      height={400}
                      className="size-20 rounded-full object-cover grayscale contrast-[1.08] sm:size-20 lg:size-[clamp(200px,19vw,300px)]"
                    />
                    <div data-name className="lg:mt-6">
                      <p className="font-headline text-[19px] font-semibold text-ink lg:text-[24px]">
                        {t.name}
                      </p>
                      <p className="mt-1 max-w-[30ch] font-mono text-[12.5px] leading-relaxed text-ink-faint lg:text-[14px]">
                        {t.title}
                      </p>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p data-name className="font-mono text-[13px] text-ink-faint lg:text-[14px]">
                      <span className="text-ember-text">{String(i + 1).padStart(2, "0")}</span> /{" "}
                      {String(PEOPLE.length).padStart(2, "0")}
                    </p>
                    <p
                      data-q
                      className="ap-cq-q mt-4 font-headline text-[clamp(2.4rem,min(11vw,2.9vw+4svh),6.25rem)] leading-[1.02] font-bold tracking-[-0.035em] text-ink"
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
            </div>
            <canvas
              data-free
              ref={canvas}
              className="pointer-events-none absolute inset-0 block h-full w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Github } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { archive, archiveTags, caseStudies, type CaseStudy } from "@/lib/work";
import { ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";

import { useMotionGSAP } from "../ds/use-motion";
import { DEMOS, DEMO_LABEL } from "./case-demos";
import { storyEnd } from "./seams";

/**
 * Projects: each case study is one pinned shot whose figure plays its claim as
 * you scroll (OptVerse locks bit-exact, DeepParse folds logs into templates,
 * VehiPlus warns inside its budget). Archive stays in place while filtering. Reduced motion shows every figure finished.
 */
export function ApProjects() {
  return (
    <div data-seam-list className="space-y-16 sm:space-y-24">
      <div>
        {caseStudies.map((c, i) => (
          <CaseShot key={c.slug} study={c} index={i} />
        ))}
      </div>
      <Archive />
    </div>
  );
}

// The line stays readable from frame one. Emphasis follows the demonstration.
const script = {
  matrix: [
    "Parallel sums drifted by a few bits.",
    "I fixed the order of operations so every run agrees.",
  ],
  logs: ["Real logs keep changing shape.", "I paired Drain with DeepSeek-R1 to find the patterns."],
  road: [
    "Cloud latency costs time on the road.",
    "I combined camera and OBD-II data on a Raspberry Pi.",
  ],
};

function CaseShot({ study, index }: { study: CaseStudy; index: number }) {
  const root = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const state = useRef<HTMLParagraphElement>(null);
  const draw = useRef<((p: number) => void) | null>(null);

  const position = useRef(1);
  // The SVG viewport and accessible caption are in the initial document.
  // Build its paths only as the camera approaches the preceding scene.
  useEffect(() => {
    const el = root.current;
    const s = svg.current;
    const st = state.current;
    if (!el || !s || !st || draw.current) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      draw.current = DEMOS[study.specimen](s, st);
      draw.current(position.current);
    }, { rootMargin: "250% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [study.specimen]);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;
      el.dataset.pin = "on";
      const phrases = Array.from(el.querySelectorAll<HTMLElement>("[data-phrase]"));
      const paint = (p: number) => {
        position.current = p;
        draw.current?.(p);
        phrases.forEach((phrase, i) => {
          const t = Math.max(0, Math.min(1, (p - 0.13 - i * 0.36) / 0.32));
          const progress = t * t * (3 - 2 * t);
          phrase.style.setProperty("--read", `${progress * 128 - 14}%`);
        });
        el.style.setProperty("--case-progress", String(p));
      };
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: storyEnd(el),
        invalidateOnRefresh: true,
        onUpdate: (self) => paint(self.progress),
        onRefresh: (self) => paint(self.progress),
      });
      paint(st.progress);
      return () => {
        st.kill();
        delete el.dataset.pin;
        phrases.forEach((phrase) => phrase.style.removeProperty("--read"));
        el.style.removeProperty("--case-progress");
        position.current = 1;
        draw.current?.(1);
      };
    },
    { scope: root }
  );

  const [name, sub] = study.title.split(":");
  return (
    <article
      ref={root}
      aria-labelledby={`case-${study.slug}`}
      className="group/shot relative py-10 data-[pin=on]:h-[199svh] data-[pin=on]:py-0 lg:py-14"
    >
      <div className="ap-track">
        <div
          data-dive-in
          data-dive-out
          data-portal-sel="figure"
          data-case={study.specimen}
          className="grid items-center gap-6 group-data-[pin=on]/shot:sticky group-data-[pin=on]/shot:top-0 group-data-[pin=on]/shot:h-lvh group-data-[pin=on]/shot:content-center lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10"
        >
          <figure className="ap-instrument relative">
            <p
              ref={state}
              aria-hidden
              className="absolute inset-x-0 bottom-0 z-10 text-center font-mono text-[11px] text-ink-muted sm:text-xs"
            >
              <b className="font-semibold text-ember-text" />
              <span />
            </p>
            <svg
              ref={svg}
              viewBox="0 0 640 440"
              aria-hidden
              className="block h-auto w-full font-mono"
            />
            <figcaption className="sr-only">{DEMO_LABEL[study.specimen]}</figcaption>
          </figure>

          <div className="ap-case-copy min-w-0">
            <p className="flex items-center gap-3 font-mono text-[11px] tracking-wide text-ink-muted sm:text-xs">
              <span className="text-ember-text">0{index + 1}</span>
              <span aria-hidden className="ap-case-track" />
              {study.role}
            </p>
            <h3
              id={`case-${study.slug}`}
              className="mt-2 font-headline text-[clamp(2.8rem,6vw,5rem)] leading-none font-extrabold tracking-[-0.055em] text-ink"
            >
              {name}
              {sub ? <span className="sr-only">: {sub.trim()}</span> : null}
            </h3>
            <p className="ap-case-line mt-3 max-w-[37ch] font-body text-[clamp(1.0625rem,1.6vw,1.4rem)] leading-snug tracking-[-0.015em]">
              {script[study.specimen].map((line) => (
                <span data-phrase key={line}>
                  {line}{" "}
                </span>
              ))}
            </p>
            <dl className="mt-5 grid grid-cols-[auto_auto_auto] justify-between gap-3 sm:mt-7">
              {study.metrics.map((m) => (
                <div key={m.label} className="min-w-0">
                  <dt className="sr-only">{m.label}</dt>
                  <dd className="font-headline text-[clamp(1rem,1.6vw,1.5rem)] leading-tight font-bold tracking-[-0.025em] [overflow-wrap:anywhere] text-ember-text">
                    {m.value}
                  </dd>
                  <dd className="mt-1 max-w-[14ch] font-body text-[12px] leading-snug text-ink-muted sm:text-[13px]">
                    {m.label}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex items-center gap-7 font-body text-sm font-semibold text-ink sm:mt-7">
              <Link
                href={`/work/${study.slug}` as Route}
                prefetch={false}
                className="group flex min-h-11 items-center gap-2 border-b border-ember hover:text-ember-text"
              >
                Read the case study
                <ArrowUpRight
                  aria-hidden
                  className="size-4 motion-safe:transition-transform group-hover:translate-x-0.5"
                />
              </Link>
              {study.repo && (
                <a
                  href={study.repo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-2 text-ink-muted hover:text-ink"
                >
                  <Github aria-hidden className="size-4" /> Code
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function Archive() {
  const [tag, setTag] = useState<(typeof archiveTags)[number]>("All");
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const root = useRef<HTMLDivElement>(null);
  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;
      el.dataset.pin = "on";
      return () => {
        delete el.dataset.pin;
      };
    },
    { scope: root }
  );

  return (
    <div ref={root} data-archive className="group/arc relative data-[pin=on]:h-[124svh]">
      <div className="ap-track">
        <div
          data-arc-stage
          data-dive-in
          data-dive-out
          data-portal-sel="h3"
          className="group-data-[pin=on]/arc:sticky group-data-[pin=on]/arc:top-0 group-data-[pin=on]/arc:grid group-data-[pin=on]/arc:h-lvh group-data-[pin=on]/arc:content-center"
        >
          <div data-arc-fit>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <div>
                <h3 className="font-headline text-[clamp(1.6rem,2.6vw,2.2rem)] leading-tight font-bold tracking-[-0.02em] text-ink">
                  Archive
                </h3>
              </div>
              <div
                role="group"
                aria-label="Filter projects"
                data-ready={ready ? "true" : undefined}
                className="flex w-full justify-between gap-1 sm:w-auto sm:gap-5"
              >
                {archiveTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={tag === t}
                    onClick={() => setTag(t)}
                    className={cn(
                      "min-h-11 border-b-2 font-mono text-xs sm:text-sm transition-colors",
                      tag === t
                        ? "border-ember text-ink"
                        : "border-transparent text-ink-muted hover:text-ink"
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 sm:mt-6">
              <ul className="ap-index grid content-start lg:grid-cols-2 lg:gap-x-14">
                {archive.map((p, index) => (
                  <li
                    key={p.title}
                    className={cn("ap-index-entry", tag !== "All" && p.tag !== tag && "hidden")}
                  >
                    <article className="flex h-full items-center gap-3 border-t border-hairline sm:gap-6">
                      <span aria-hidden data-seam-copy className="font-mono text-xs text-ember-text">
                        0{index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-headline text-[clamp(14px,3.8vw,19px)] leading-tight font-semibold tracking-tight text-ink">
                          {p.title}
                        </h4>
                        <p className="hidden font-mono text-xs text-ink-muted sm:mt-1 sm:block">
                          {p.category}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-3 font-mono text-xs sm:gap-5 sm:text-sm">
                        {p.repo ? (
                          <a
                            aria-label={`Code for ${p.title}`}
                            href={p.repo}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="py-3 text-ink-muted hover:text-ember-text"
                          >
                            Code
                          </a>
                        ) : null}
                        {p.demo ? (
                          <a
                            href={p.demo}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="py-3 text-ink-muted hover:text-ember-text"
                          >
                            {p.demo.includes("github.com") ? "Download" : "Live"}
                          </a>
                        ) : null}
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

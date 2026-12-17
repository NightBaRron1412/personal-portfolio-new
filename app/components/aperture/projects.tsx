"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Github } from "lucide-react";
import { archive, archiveTags, caseStudies, type CaseStudy } from "@/lib/work";
import { ScrollTrigger } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { PillLink } from "../ds/pill-link";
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

function CaseShot({ study, index }: { study: CaseStudy; index: number }) {
  const root = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const state = useRef<HTMLParagraphElement>(null);
  const draw = useRef<((p: number) => void) | null>(null);

  // build the figure once; until the scroll takes over it shows the finished state
  useLayoutEffect(() => {
    const s = svg.current;
    const st = state.current;
    if (!s || !st || draw.current) return;
    draw.current = DEMOS[study.specimen](s, st);
    draw.current(1);
  }, [study.specimen]);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;
      el.dataset.pin = "on";
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: storyEnd(el),
        invalidateOnRefresh: true,
        onUpdate: (self) => draw.current?.(self.progress),
        onRefresh: (self) => draw.current?.(self.progress),
      });
      draw.current?.(st.progress);
      return () => {
        st.kill();
        delete el.dataset.pin;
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
      className="group/shot relative py-10 data-[pin=on]:h-[192svh] data-[pin=on]:py-0 lg:py-14"
    >
      <div className="ap-track">
        <div
          data-dive-in
          data-dive-out
          data-portal-sel="figure"
          className="grid items-center gap-6 group-data-[pin=on]/shot:sticky group-data-[pin=on]/shot:top-0 group-data-[pin=on]/shot:h-svh group-data-[pin=on]/shot:content-center lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14"
        >
          <figure className="relative overflow-hidden rounded-core bg-[radial-gradient(ellipse_at_center,rgba(240,24,46,0.09),transparent_70%)] p-2 sm:p-3">
            <p
              ref={state}
              aria-hidden
              className="absolute top-3 left-4 z-10 font-mono text-[11px] text-ink-faint sm:top-4 sm:left-5 sm:text-[12px]"
            >
              <b className="font-semibold text-ember-text" />
              <span />
            </p>
            <svg
              ref={svg}
              viewBox="0 0 640 440"
              aria-hidden
              className="block h-auto w-full pt-6 font-mono sm:pt-7"
            />
            <figcaption className="sr-only">{DEMO_LABEL[study.specimen]}</figcaption>
          </figure>

          <div className="min-w-0">
            <p className="font-mono text-[12px] text-ink-faint">
              <span className="text-ember-text">Case study {index + 1}</span> · {study.role}
            </p>
            <h3
              id={`case-${study.slug}`}
              className="mt-2 font-headline text-[clamp(2rem,4.4vw,4rem)] leading-[1] font-bold tracking-[-0.035em] text-ink"
            >
              {name}
              {sub ? <span className="sr-only">: {sub.trim()}</span> : null}
            </h3>
            <p className="mt-3 max-w-[46ch] font-body text-[15px] leading-relaxed text-ink-muted sm:text-[17px] [@media(max-height:700px)]:hidden">
              {study.line}
            </p>

            <dl className="mt-5 grid grid-cols-3 gap-3 sm:mt-7">
              {study.metrics.map((m) => (
                <div key={m.label} className="min-w-0 border-t border-ember-line pt-3">
                  <dt className="sr-only">{m.label}</dt>
                  <dd className="font-headline text-[clamp(1rem,1.6vw,1.6rem)] leading-tight font-bold tracking-[-0.02em] [overflow-wrap:anywhere] text-ember-text">
                    {m.value}
                  </dd>
                  <dd className="mt-1 font-body text-[12px] leading-snug text-ink-faint sm:text-[13px]">
                    {m.label}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
              <PillLink
                href={`/work/${study.slug}`}
                label="Read the case study"
                variant="primary"
              />
              {study.repo ? (
                <PillLink
                  href={study.repo}
                  label="Code"
                  meta="GitHub"
                  variant="tertiary"
                  icon={<Github className="size-4" />}
                />
              ) : null}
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
          className="group-data-[pin=on]/arc:sticky group-data-[pin=on]/arc:top-0 group-data-[pin=on]/arc:grid group-data-[pin=on]/arc:h-svh group-data-[pin=on]/arc:content-center"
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
                      <span aria-hidden className="font-mono text-xs text-ember-text">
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

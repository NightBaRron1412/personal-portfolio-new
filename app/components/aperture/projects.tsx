"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Github } from "lucide-react";
import { archive, archiveTags, caseStudies, type CaseStudy } from "@/lib/work";
import { Flip, ScrollTrigger, gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { PillLink } from "../ds/pill-link";
import { useMotionGSAP } from "../ds/use-motion";
import { DEMOS, DEMO_LABEL } from "./case-demos";
import { storyEnd } from "./seams";

/**
 * Projects: each case study is one pinned shot whose figure plays its claim as
 * you scroll (OptVerse locks bit-exact, DeepParse folds logs into templates,
 * VehiPlus warns inside its budget). Then the archive dives in from depth and
 * lands as one grid you can filter. Reduced motion shows every figure finished.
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
      <div data-dive-in data-dive-out data-portal-sel="figure" className="grid items-center gap-6 group-data-[pin=on]/shot:sticky group-data-[pin=on]/shot:top-0 group-data-[pin=on]/shot:h-svh group-data-[pin=on]/shot:content-center lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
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
            <PillLink href={`/work/${study.slug}`} label="Read the case study" variant="primary" />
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

// the cards land in this order, so the grid fills from scattered points, not row by row
const LANDING = [5, 2, 6, 1, 4, 7, 0, 3];
const STREAKS = 14;

function Archive() {
  const grid = useRef<HTMLUListElement>(null);
  const pending = useRef<{ state: Flip.FlipState; height: number; leaving: HTMLElement[] } | null>(
    null
  );
  const busy = useRef(false);
  // a click that lands mid-animation is kept and played as soon as it ends
  const queued = useRef<(typeof archiveTags)[number] | null>(null);
  const [tag, setTag] = useState<(typeof archiveTags)[number]>("All");
  const current = useRef(tag);
  // set once React owns the buttons, so a click before hydration is not lost silently
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const reduced = () =>
    document.documentElement.dataset.forceMotion === "false" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const choose = (t: (typeof archiveTags)[number]) => {
    const ul = grid.current;
    if (busy.current) {
      queued.current = t;
      return;
    }
    if (t === current.current) return;
    if (!ul || reduced() || matchMedia("(pointer: coarse)").matches) {
      setTag(t);
      return;
    }
    busy.current = true;
    const cards = Array.from(ul.querySelectorAll<HTMLElement>("[data-card]")).filter(
      (c) => c.offsetParent !== null
    );
    const leaving = cards.filter((c) => t !== "All" && c.dataset.tag !== t);
    const staying = cards.filter((c) => !leaving.includes(c));
    const commit = () => {
      // Leaving cards stay at opacity 0 until React has hidden them: clearing
      // their tween first painted one frame of every card at full opacity.
      // flushSync keeps the hide and the Flip in the same frame as the fade end.
      pending.current = { state: Flip.getState(staying), height: ul.offsetHeight, leaving };
      flushSync(() => setTag(t));
    };
    if (!leaving.length) return commit();
    // the cards that are going fold away first, then the rest move
    gsap.to(leaving, {
      opacity: 0,
      y: 12,
      scale: 0.95,
      duration: 0.32,
      ease: "power2.in",
      stagger: 0.035,
      onComplete: commit,
    });
  };

  const chooseRef = useRef(choose);
  useLayoutEffect(() => {
    current.current = tag;
    chooseRef.current = choose;
  });

  useLayoutEffect(() => {
    const ul = grid.current;
    const p = pending.current;
    if (!ul || !p) return;
    pending.current = null;
    gsap.set(p.leaving, { clearProps: "opacity,transform" });
    const visible = Array.from(ul.querySelectorAll<HTMLElement>("[data-card]")).filter(
      (c) => c.offsetParent !== null
    );
    gsap.fromTo(
      ul,
      { height: p.height },
      { height: ul.offsetHeight, duration: 0.75, ease: "spring", clearProps: "height" }
    );
    Flip.from(p.state, {
      targets: visible,
      duration: 0.75,
      ease: "spring",
      stagger: 0.025,
      onEnter: (els) => {
        return gsap.fromTo(
          els,
          { opacity: 0, y: 26, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: "spring", stagger: 0.06, delay: 0.12 }
        );
      },
      onComplete: () => {
        release();
        // the grid changed height: re-measure everything below it
        ScrollTrigger.refresh();
      },
    });
    // a crimson scan line sweeps the grid as it re-forms
    if (sweep.current) {
      gsap.fromTo(
        sweep.current,
        { top: "0%", autoAlpha: 1 },
        { top: "100%", autoAlpha: 0, duration: 0.9, ease: "power2.inOut" }
      );
    }
    // Flip may have nothing to move; never leave the buttons locked
    const safety = gsap.delayedCall(1.4, release);
    function release() {
      safety?.kill();
      if (!busy.current) return;
      busy.current = false;
      const next = queued.current;
      queued.current = null;
      if (next) chooseRef.current(next);
    }
  }, [tag]);

  // The dive: as the grid comes up the screen, light streaks rush out from its
  // center and the cards fly out of the depth to their places, tied to the
  // scroll. The article inside each card moves, so the filter's Flip (which
  // moves the list items) never fights it.
  const root = useRef<HTMLDivElement>(null);
  const sweep = useRef<HTMLSpanElement>(null);
  const field = useRef<HTMLDivElement>(null);
  useMotionGSAP(
    ({ reduced: r }) => {
      const ul = grid.current;
      if (r || !ul) return;
      const cards = Array.from(ul.querySelectorAll<HTMLElement>("[data-card] > article"));
      const streaks = Array.from(field.current?.children ?? []);
      const el = root.current;
      const stage = el?.querySelector<HTMLElement>("[data-arc-stage]");
      const fit = el?.querySelector<HTMLElement>("[data-arc-fit]");
      if (!el || !stage || !fit) return;
      // the archive is one pinned scene: it holds the screen while the cards
      // fly in, then the camera dives on into Experience (see Seams)
      el.dataset.pin = "on";
      // all of it must fit one screen: a short phone scales the grid down
      const scale = () => {
        // a culled section (phones) has no layout to measure: keep the last fit
        if (el.closest("section[data-cull]")) return;
        fit.style.transform = "";
        fit.style.marginBottom = "";
        const room = stage.clientHeight - 104;
        const need = fit.offsetHeight;
        if (need > room) {
          const k = room / need;
          fit.style.transformOrigin = "50% 0";
          fit.style.transform = `scale(${k.toFixed(3)})`;
          // take up only the scaled height, so the scene centers what is seen
          fit.style.marginBottom = `${-(need - room).toFixed(1)}px`;
        }
      };
      scale();
      ScrollTrigger.addEventListener("refreshInit", scale);
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: el,
          // the cards start out of the depth while the scene is still rising
          // (seen through the portal it is dived into from)
          start: () => `top ${window.innerHeight * 0.85}px`,
          end: storyEnd(el),
          scrub: true,
        },
      });
      tl.fromTo(
        streaks,
        { scaleX: 0.05, xPercent: 0, autoAlpha: 0 },
        { scaleX: 1, xPercent: 60, autoAlpha: 1, duration: 0.35, stagger: 0.012 },
        0
      ).to(streaks, { autoAlpha: 0, xPercent: 110, duration: 0.3, stagger: 0.012 }, 0.32);
      cards.forEach((c, i) => {
        tl.fromTo(
          c,
          // opacity, not autoAlpha: a card waiting in the depth must stay in the
          // accessibility tree, or screen readers skip it until it lands
          { z: -900, y: 40, rotateX: 18, opacity: 0 },
          { z: 0, y: 0, rotateX: 0, opacity: 1, duration: 0.42, ease: "power2.out" },
          0.08 + (LANDING[i % LANDING.length] ?? i) * 0.06
        );
      });
      return () => {
        ScrollTrigger.removeEventListener("refreshInit", scale);
        tl.scrollTrigger?.kill();
        tl.kill();
        gsap.set([...cards, ...streaks], { clearProps: "all" });
        fit.style.transform = "";
        fit.style.marginBottom = "";
        delete el.dataset.pin;
      };
    },
    { scope: root }
  );

  return (
    <div ref={root} data-archive className="group/arc relative data-[pin=on]:h-[165svh]">
      <div className="ap-track">
      <div
        data-arc-stage
        data-dive-in
        data-dive-out
        data-portal-sel="[data-card]:not(.hidden) > article"
        className="group-data-[pin=on]/arc:sticky group-data-[pin=on]/arc:top-0 group-data-[pin=on]/arc:grid group-data-[pin=on]/arc:h-svh group-data-[pin=on]/arc:content-center group-data-[pin=on]/arc:overflow-hidden group-data-[pin=on]/arc:pt-20"
      >
      <div data-arc-fit>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h3 className="font-headline text-[clamp(1.6rem,2.6vw,2.2rem)] leading-tight font-bold tracking-[-0.02em] text-ink">
            The archive
          </h3>
          <p className="mt-2 max-w-[56ch] font-body text-[16px] text-ink-muted">
            Products, tools and experiments.
          </p>
        </div>
        <div
          role="group"
          aria-label="Filter projects"
          data-ready={ready ? "true" : undefined}
          className="flex flex-wrap gap-1.5 sm:gap-2"
        >
          {archiveTags.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tag === t}
              onClick={() => choose(t)}
              className={cn(
                "min-h-11 rounded-pill border px-3 font-body text-[13px] font-semibold sm:px-4 sm:text-[14px] transition-colors duration-300",
                tag === t
                  ? "border-[#d81428] bg-[#d81428] text-white" // 5.2:1 for white text (ember itself is 4.3:1)
                  : "border-hairline text-ink-muted hover:border-hairline-strong hover:text-ink"
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* one reveal for the whole grid: per-card reveals left cards that were
          filtered out unrevealed, so they popped in late when shown again */}
      <div className="relative mt-8 sm:mt-10">
        <div
          ref={field}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 size-0"
        >
          {Array.from({ length: STREAKS }, (_, i) => (
            <span
              key={i}
              className="invisible absolute top-0 left-0 h-px w-[46vw] origin-left bg-linear-to-r from-transparent via-ember to-transparent"
              style={{ rotate: `${(i / STREAKS) * 360 + 7}deg` }}
            />
          ))}
        </div>
        <span
          ref={sweep}
          aria-hidden
          className="pointer-events-none invisible absolute inset-x-0 z-10 h-px bg-ember shadow-[0_0_14px_rgba(240,40,60,0.9)]"
        />
        <ul
          ref={grid}
          className="relative grid grid-cols-2 content-start gap-3 perspective-[1100px] sm:gap-4 lg:grid-cols-4"
        >
          {archive.map((p) => (
            <li
              key={p.title}
              data-card
              data-tag={p.tag}
              data-flip-id={p.title}
              className={cn("relative transform-3d", tag !== "All" && p.tag !== tag && "hidden")}
            >
              <article className="flex h-full flex-col rounded-core border border-hairline bg-core p-4 transition-colors duration-300 hover:border-hairline-strong sm:p-5">
                <p className="font-mono text-[12px] text-ink-faint">{p.category}</p>
                <h4 className="mt-2 font-headline text-[17px] leading-tight font-bold tracking-[-0.015em] text-ink sm:text-[20px]">
                  {p.title}
                </h4>
                <p
                  className="mt-3 hidden font-body text-[14px] leading-relaxed text-ink-muted sm:line-clamp-3"
                  title={p.description}
                >
                  {p.description}
                </p>
                <p className="mt-3 hidden font-mono text-[11px] leading-relaxed text-ink-faint sm:mt-4 sm:block sm:text-[12px]">
                  {p.tech.slice(0, 3).join(" · ")}
                </p>
                <div className="mt-auto flex gap-4 pt-4 font-body text-[14px] font-semibold sm:gap-5 sm:pt-5">
                  {p.repo ? (
                    <a
                      href={p.repo}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-ink underline decoration-hairline-strong underline-offset-4 hover:text-ember-text hover:decoration-ember"
                    >
                      Code
                    </a>
                  ) : null}
                  {p.demo ? (
                    <a
                      href={p.demo}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-ink underline decoration-hairline-strong underline-offset-4 hover:text-ember-text hover:decoration-ember"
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

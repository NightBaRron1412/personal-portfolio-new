"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Github } from "lucide-react";
import { archive, archiveTags, caseStudies, type CaseStudy } from "@/lib/work";
import { Flip, ScrollTrigger, gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { PillLink } from "../ds/pill-link";
import { useMotionGSAP } from "../ds/use-motion";
import { Reveal } from "../reveal";
import { ProjectSpecimen } from "./specimens";
import { ArchiveTunnel } from "./archive-tunnel";
import { useMotionPreference } from "../../motion-provider";

/**
 * Projects: three case studies in a horizontal reel that pins while you scroll
 * through it on large screens (a short glitch marks each new card), then the
 * archive, filterable by tag with Flip. Smaller screens get a sticky card stack.
 */
export function ApProjects() {
  return (
    <div className="space-y-24 sm:space-y-32">
      <Reel />
      <ArchiveSwitch />
    </div>
  );
}

function Reel() {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const tr = track.current;
      if (!el || !tr || reduced) return;
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        // the sideways layout only exists while the pin runs; reduced motion and
        // no-JS visitors keep the stacked cards
        el.dataset.reel = "on";
        const distance = () => tr.scrollWidth - window.innerWidth;
        const tween = gsap.to(tr, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const i = Math.min(
                caseStudies.length - 1,
                Math.round(self.progress * (caseStudies.length - 1))
              );
              setCurrent((c) => (c === i ? c : i));
            },
          },
        });
        return () => {
          tween.kill();
          delete el.dataset.reel;
        };
      });
      // Phones and tablets: a card stack. Each case study sticks once you have
      // read to its bottom, and the next one slides up over it while it sinks.
      mm.add("(max-width: 1023px)", () => {
        const cards = Array.from(tr.querySelectorAll<HTMLElement>(":scope > article"));
        const place = () => {
          for (const c of cards) {
            c.style.position = "sticky";
            c.style.top = `${Math.min(76, window.innerHeight - c.offsetHeight - 12)}px`;
          }
        };
        place();
        const tweens = cards.slice(0, -1).map((c, i) =>
          gsap.to(c, {
            scale: 0.9,
            opacity: 0.35,
            transformOrigin: "50% 0%",
            ease: "none",
            scrollTrigger: {
              trigger: cards[i + 1],
              start: "top bottom",
              end: () =>
                `top ${Math.max(76, window.innerHeight - cards[i + 1].offsetHeight - 12)}px`,
              scrub: true,
              invalidateOnRefresh: true,
              onRefresh: place,
            },
          })
        );
        return () => {
          tweens.forEach((t) => t.kill());
          for (const c of cards) {
            c.style.position = "";
            c.style.top = "";
          }
        };
      });
      return () => mm.revert();
    },
    { scope: root }
  );

  return (
    <div
      ref={root}
      className="group/reel relative data-[reel=on]:mx-[calc(50%-50vw)] data-[reel=on]:flex data-[reel=on]:h-screen data-[reel=on]:w-screen data-[reel=on]:flex-col data-[reel=on]:justify-center data-[reel=on]:overflow-hidden"
    >
      <div
        ref={track}
        className="flex flex-col gap-6 group-data-[reel=on]/reel:w-max group-data-[reel=on]/reel:flex-row group-data-[reel=on]/reel:gap-10 group-data-[reel=on]/reel:px-[max(2rem,calc(50vw-36rem))]"
      >
        {caseStudies.map((c, i) => (
          <Card key={c.slug} study={c} index={i} active={current === i} />
        ))}
      </div>
      <div
        aria-hidden
        className="mt-8 hidden items-center gap-4 px-[max(2rem,calc(50vw-36rem))] font-mono text-[12px] text-ink-faint group-data-[reel=on]/reel:flex"
      >
        <span className="text-ember-text">{String(current + 1).padStart(2, "0")}</span>
        <span className="relative h-px w-40 bg-hairline">
          <span
            className="absolute inset-y-0 left-0 bg-ember transition-[width] duration-500 ease-spring"
            style={{ width: `${((current + 1) / caseStudies.length) * 100}%` }}
          />
        </span>
        <span>{String(caseStudies.length).padStart(2, "0")}</span>
        <span className="ml-4">Keep scrolling</span>
      </div>
    </div>
  );
}

function Card({ study, index, active }: { study: CaseStudy; index: number; active: boolean }) {
  return (
    <article
      className={cn(
        "rounded-bezel border border-hairline bg-shell p-1.5 group-data-[reel=on]/reel:w-[min(72rem,84vw)] group-data-[reel=on]/reel:shrink-0",
        "transition-[border-color] duration-500",
        active && "group-data-[reel=on]/reel:border-ember-line"
      )}
    >
      {/* Phones read it top-down: name first, then the figure, then the numbers.
          Wide screens put the figure on the left and everything else on the right. */}
      <div className="grid h-full gap-6 rounded-core bg-linear-to-b from-core to-core-deep p-4 shadow-[var(--ap-highlight)] sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-0 lg:p-8">
        <header className="min-w-0 lg:col-start-2 lg:row-start-1">
          <p className="font-mono text-[12px] text-ink-faint">
            <span className="text-ember-text">Case study {index + 1}</span> · {study.role}
          </p>
          <h3
            key={active ? "on" : "off"}
            className={cn(
              "mt-3 font-headline text-[clamp(1.75rem,2.6vw,2.4rem)] leading-[1.05] font-bold tracking-[-0.025em] text-ink",
              active && "group-data-[reel=on]/reel:ap-glitch-once"
            )}
          >
            {study.title.split(":")[0]}
            <span className="mt-1 block text-[0.55em] leading-tight font-semibold tracking-[-0.01em] text-ink-muted">
              {study.title.split(":")[1]?.trim()}
            </span>
          </h3>
        </header>
        <ProjectSpecimen
          kind={study.specimen}
          className="w-full lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-[26rem]"
        />
        <div className="flex min-w-0 flex-col lg:col-start-2 lg:row-start-2">
          {/* the full story lives in the case study; phones skip straight to the numbers */}
          <p className="mt-4 hidden max-w-[52ch] font-body text-[16px] leading-relaxed text-ink-muted lg:block">
            {study.description}
          </p>

          <dl className="grid grid-cols-3 gap-3 border-t border-hairline pt-5 lg:mt-6">
            {study.metrics.map((m) => (
              <div key={m.label} className="min-w-0">
                <dt className="sr-only">{m.label}</dt>
                <dd className="font-headline text-[clamp(0.9rem,1.35vw,1.3rem)] leading-tight font-bold tracking-[-0.02em] [overflow-wrap:anywhere] text-ember-text">
                  {m.value}
                </dd>
                <dd className="mt-1 font-body text-[13px] leading-snug text-ink-faint">
                  {m.label}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-auto flex flex-wrap gap-3 pt-7">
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
    </article>
  );
}

/** Phones with motion get the tunnel; large screens and reduced motion get the grid. */
function ArchiveSwitch() {
  const { hydrated, motionEnabled } = useMotionPreference();
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(max-width: 1023px)");
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return hydrated && motionEnabled && phone ? <ArchiveTunnel /> : <Archive />;
}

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
    if (!ul || reduced()) {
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
        // shown again by the filter: show them whole; the refresh at the end
        // hands any that are below the fold back to their scroll scan
        gsap.set(
          els.map((el) => el.querySelector("article")),
          { clipPath: "inset(0% 0% 0% 0%)" }
        );
        return gsap.fromTo(
          els,
          { opacity: 0, y: 26, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: "spring", stagger: 0.06, delay: 0.12 }
        );
      },
      onComplete: () => {
        release();
        // cards that were hidden had no size: re-measure their scan-in triggers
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

  // Each card scans in as it reaches the screen: a crimson line draws down it
  // and the card is revealed behind the line, tied to the scroll.
  const root = useRef<HTMLDivElement>(null);
  const sweep = useRef<HTMLSpanElement>(null);
  useMotionGSAP(
    ({ reduced: r }) => {
      if (r || !grid.current) return;
      const items = Array.from(grid.current.querySelectorAll<HTMLElement>("[data-card]"));
      const tls = items.map((li) => {
        const card = li.querySelector("article");
        const line = li.querySelector("[data-scanline]");
        return gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: li, start: "top 96%", end: "top 62%", scrub: 0.4 },
          })
          .fromTo(
            card,
            { clipPath: "inset(0% 0% 100% 0%)" },
            { clipPath: "inset(0% 0% 0% 0%)", duration: 1 },
            0
          )
          .fromTo(card?.children ?? [], { y: 18 }, { y: 0, duration: 1, stagger: 0.05 }, 0)
          .fromTo(line, { top: "0%", autoAlpha: 1 }, { top: "100%", duration: 1 }, 0)
          .to(line, { autoAlpha: 0, duration: 0.15 }, 0.95);
      });
      return () =>
        tls.forEach((t) => {
          t.scrollTrigger?.kill();
          t.kill();
        });
    },
    { scope: root }
  );

  return (
    <div ref={root}>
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
          className="flex flex-wrap gap-2"
        >
          {archiveTags.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tag === t}
              onClick={() => choose(t)}
              className={cn(
                "min-h-11 rounded-pill border px-4 font-body text-[14px] font-semibold transition-colors duration-300",
                tag === t
                  ? "border-ember bg-ember text-white"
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
      <Reveal className="relative mt-10">
        <span
          ref={sweep}
          aria-hidden
          className="pointer-events-none invisible absolute inset-x-0 z-10 h-px bg-ember shadow-[0_0_14px_rgba(240,40,60,0.9)]"
        />
        <ul ref={grid} className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {archive.map((p) => (
            <li
              key={p.title}
              data-card
              data-tag={p.tag}
              data-flip-id={p.title}
              className={cn("relative", tag !== "All" && p.tag !== tag && "hidden")}
            >
              <span
                data-scanline
                aria-hidden
                className="pointer-events-none invisible absolute inset-x-0 z-10 h-px bg-ember shadow-[0_0_12px_rgba(240,40,60,0.9)]"
              />
              <article className="flex h-full flex-col rounded-core border border-hairline bg-core p-6 transition-colors duration-300 hover:border-hairline-strong">
                <p className="font-mono text-[12px] text-ink-faint">{p.category}</p>
                <h4 className="mt-2 font-headline text-[21px] leading-tight font-bold tracking-[-0.015em] text-ink">
                  {p.title}
                </h4>
                <p
                  className="mt-3 line-clamp-3 font-body text-[15px] leading-relaxed text-ink-muted"
                  title={p.description}
                >
                  {p.description}
                </p>
                <p className="mt-4 font-mono text-[12px] leading-relaxed text-ink-faint">
                  {p.tech.join(" · ")}
                </p>
                <div className="mt-auto flex gap-5 pt-5 font-body text-[14px] font-semibold">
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
      </Reveal>
    </div>
  );
}

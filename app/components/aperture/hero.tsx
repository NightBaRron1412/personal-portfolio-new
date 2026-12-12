"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Github, Linkedin, Mail } from "lucide-react";
import { profile } from "@/data/profile";
import { scrollToId, cn } from "@/lib/utils";
import { ScrollTrigger, gsap } from "@/lib/gsap";
import { EYE_NAMES, FramekindEye } from "../eye/framekind-eye";
import type { FramekindEyeEngine } from "../eye/framekind/engine";
import { useMotionGSAP, useReducedMotion } from "../ds/use-motion";
import { PillLink } from "../ds/pill-link";
import { Crows, type CrowsApi } from "./crows";
import { HeroAtmosphere } from "./atmosphere";

/** The Sharingan line: 1, 2, 3 tomoe, the Mangekyō forms, then Rinne Sharingan. */
const SHARINGAN_LINE = [0, 1, 2, 3, 4, 5, 6, 13];
/** Awakening on load: 1 → 2 → 3 tomoe → Itachi's Mangekyō (ms after the eye starts). */
const AWAKENING: [number, number][] = [
  [1, 1700],
  [2, 3300],
  [3, 5100],
];

export function ApertureHero() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const rings = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const crows = useRef<CrowsApi>(null);
  const engine = useRef<FramekindEyeEngine | null>(null);
  const reduced = useReducedMotion();
  const [eye, setEye] = useState(0);
  const [ready, setReady] = useState(false);

  // Awakening: step the held eye up the Sharingan line, unless the visitor takes over.
  useEffect(() => {
    if (!ready || reduced) return;
    const timers: number[] = [];
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
    for (const [dot, at] of AWAKENING) {
      timers.push(
        window.setTimeout(() => {
          if (!cancelled) engine.current?.jumpToEye(dot, true);
        }, at)
      );
    }
    const el = section.current;
    el?.addEventListener("pointerdown", cancel, { once: true });
    return () => {
      cancel();
      el?.removeEventListener("pointerdown", cancel);
    };
  }, [ready, reduced]);

  // Scroll dive: pin the hero, push into the pupil, scatter the crows. The
  // pin adds no spacing, so the page rises over the dive instead of leaving an
  // empty screen; the pupil opens onto the same fixed sky the page sits on,
  // then the hero fades out entirely, so no edge is left to scroll past.
  useMotionGSAP(
    ({ reduced: r }) => {
      if (r || !section.current) return;
      let burst = false;
      let world = false;
      const setWorld = (on: boolean) => {
        if (on === world) return;
        world = on;
        window.dispatchEvent(new CustomEvent("ap:world", { detail: on }));
      };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section.current,
          start: "top top",
          end: () => `+=${Math.round(window.innerHeight * 0.85)}`,
          pin: true,
          pinSpacing: false,
          scrub: 0.5,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (!burst && self.progress > 0.05 && self.direction > 0) {
              burst = true;
              crows.current?.burst(0.5, 0.48);
            }
            if (self.progress < 0.01) burst = false;
            setWorld(self.progress > 0.3);
          },
        },
      });
      tl.to(cue.current, { autoAlpha: 0, duration: 0.08 }, 0)
        .to(copy.current, { autoAlpha: 0, y: -60, duration: 0.3 }, 0)
        .to(stage.current, { scale: 2.6, duration: 0.62, ease: "power2.in" }, 0)
        // genjutsu: the pupil opens onto the crimson sky the rest of the site lives in
        .set(veil.current, { autoAlpha: 1 }, 0.26)
        .fromTo(
          veil.current,
          { "--ap-open": "0%" },
          { "--ap-open": "90%", duration: 0.36, ease: "power2.in" },
          0.26
        )
        .fromTo(
          rings.current?.children ?? [],
          { scale: 0.05, autoAlpha: 0.9 },
          { scale: 3.2, autoAlpha: 0, duration: 0.42, stagger: 0.08, ease: "power1.out" },
          0.28
        )
        // the eye is fully covered now: drop it, then let the veil melt into the fixed sky
        .set(scene.current, { autoAlpha: 0 }, 0.63)
        .to(veil.current, { autoAlpha: 0, duration: 0.3 }, 0.66)
        .set({}, {}, 1);
      return () => {
        setWorld(false);
        tl.scrollTrigger?.kill();
        tl.kill();
      };
    },
    { scope: section }
  );

  return (
    <section
      ref={section}
      id="home"
      aria-label="Intro"
      className="relative z-0 h-svh min-h-[600px] w-full overflow-hidden text-ink"
    >
      <div ref={scene} className="absolute inset-0 bg-obsidian">
        {/* The eye is drawn much larger than the viewport and cropped, so it fills the screen above the copy. */}
        <div
          ref={stage}
          className="absolute inset-x-0 -top-[36%] h-[130%] will-change-transform sm:-inset-x-[12%] sm:-top-[52%] sm:h-[180%]"
        >
          <FramekindEye
            engineRef={engine}
            className="absolute inset-0"
            cycle={false}
            eye={reduced ? 3 : 0}
            sequence={SHARINGAN_LINE}
            onEyeChange={(e) => setEye(e)}
            onMode={(m) => setReady(m === "webgl")}
          />
        </div>

        <HeroAtmosphere />

        {/* vertical Sharingan lettering on the right edge */}
        <div
          aria-hidden
          className="ap-kanji pointer-events-none absolute top-1/2 right-4 hidden -translate-y-[60%] font-headline text-[min(15vh,140px)] lg:block xl:right-10"
          lang="ja"
        >
          写輪眼
        </div>

        {/* scrims keep the copy legible over the eye */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_45%,transparent_40%,rgba(5,3,4,0.85)_100%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-linear-to-t from-obsidian via-obsidian/80 to-transparent"
        />

        <Crows ref={crows} className="absolute inset-0 z-20" />
      </div>

      <div
        ref={copy}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto max-w-6xl px-5 pb-10 sm:px-8 sm:pb-14 lg:pb-16"
      >
        <h1 className="font-headline text-[clamp(60px,10vw,168px)] leading-[0.86] font-extrabold tracking-[-0.05em] [font-stretch:112%] [text-shadow:0_4px_40px_rgba(0,0,0,0.65)]">
          Amir <span className="text-ember">Shetaia</span>
        </h1>
        <p className="mt-5 font-headline text-[clamp(19px,2vw,28px)] leading-tight font-semibold tracking-[-0.01em] text-ink">
          Senior Software Engineer <span className="text-ink-muted">at</span> AMD
        </p>
        <p className="mt-2 max-w-xl text-[16px] leading-snug text-ink-muted sm:text-[18px]">
          GPU drivers for ROCm, deterministic solvers, and the systems underneath.
        </p>
        <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => scrollToId("contact")}
            className="group inline-flex h-12 items-center gap-3 rounded-pill bg-ember py-1.5 pr-1.5 pl-5 text-[15px] font-semibold text-white transition-[background-color,transform] duration-300 ease-spring hover:bg-[#ff2a40] active:scale-[0.98]"
          >
            Get in touch
            <span className="grid size-9 place-items-center overflow-hidden rounded-full bg-black/25">
              <ArrowDown
                strokeWidth={2.25}
                className="size-[18px] transition-transform duration-500 ease-spring group-hover:translate-y-0.5"
              />
            </span>
          </button>
          <PillLink href={profile.resumeUrl} label="Résumé" meta="PDF" variant="secondary" />
          <div className="ml-1 flex items-center gap-1">
            <IconLink href={profile.social.github} label="GitHub">
              <Github className="size-[18px]" />
            </IconLink>
            <IconLink href={profile.social.linkedin} label="LinkedIn">
              <Linkedin className="size-[18px]" />
            </IconLink>
            <IconLink href={profile.social.email} label="Email">
              <Mail className="size-[18px]" />
            </IconLink>
          </div>
        </div>
      </div>

      <div
        ref={cue}
        className="absolute right-5 bottom-10 z-10 hidden flex-col items-end gap-3 font-mono text-[11px] tracking-[0.14em] text-ink-faint uppercase sm:right-8 sm:bottom-14 md:flex lg:bottom-16"
      >
        <span className="text-ember-text" data-testid="hero-eye">
          {String(SHARINGAN_LINE.indexOf(eye) + 1).padStart(2, "0")} /{" "}
          {String(SHARINGAN_LINE.length).padStart(2, "0")} · {EYE_NAMES[eye]}
        </span>
        <span>Click the eye to evolve</span>
        <button
          type="button"
          onClick={() => scrollToId("about")}
          className="pointer-events-auto mt-2 inline-flex items-center gap-2 text-ink-muted transition-colors hover:text-ember-text"
          aria-label="Scroll to about"
        >
          Scroll <ArrowDown className={cn("size-3.5", !reduced && "animate-bounce")} />
        </button>
      </div>

      <div
        ref={veil}
        aria-hidden
        className="ap-genjutsu pointer-events-none invisible absolute inset-0 z-30 overflow-hidden"
      >
        <div className="ap-genjutsu-sky" />
        <div ref={rings}>
          <span className="ap-genjutsu-ring" />
          <span className="ap-genjutsu-ring" />
          <span className="ap-genjutsu-ring" />
        </div>
      </div>
    </section>
  );
}

function IconLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      aria-label={label}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="grid size-11 place-items-center rounded-full border border-hairline text-ink-muted transition-colors duration-300 ease-spring hover:border-ember-line hover:text-ember-text"
    >
      {children}
    </a>
  );
}

// Keep ScrollTrigger measurements right once fonts swap in.
if (typeof window !== "undefined") {
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

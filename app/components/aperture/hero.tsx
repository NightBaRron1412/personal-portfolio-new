"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Github, Linkedin, Mail } from "lucide-react";
import { profile } from "@/data/profile";
import { scrollToId, cn } from "@/lib/utils";
import { ScrollTrigger, SplitText, gsap } from "@/lib/gsap";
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
  const name = useRef<HTMLHeadingElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const runway = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const crows = useRef<CrowsApi>(null);
  const engine = useRef<FramekindEyeEngine | null>(null);
  const reduced = useReducedMotion();
  const [eye, setEye] = useState(0);
  const [ready, setReady] = useState(false);
  // "unsupported" = no WebGL2: the eye is a still drawing, so it can't be clicked or counted.
  const [stillEye, setStillEye] = useState(false);

  // Every secret found: the eye turns to the Rinnegan, the one eye the line skips.
  useEffect(() => {
    const unlock = () => engine.current?.jumpToEye(12, true);
    window.addEventListener("secrets:complete", unlock);
    return () => window.removeEventListener("secrets:complete", unlock);
  }, []);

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

  // Scroll dive, shot by shot: letterbox bars close in, the name breaks apart
  // letter by letter, the eye pushes in and spins up, glitches as the genjutsu
  // is cast, then the camera flies through the pupil, where the blood moon
  // forms out of glyphs and resolves into the real moon (drawn by Arrival from
  // the --ap-moon-* variables set here). The pin adds no spacing; a short
  // runway lets the dive play full screen before the page rises, and the hero
  // fades out entirely, so no edge is left to scroll past.
  useMotionGSAP(
    ({ reduced: r }) => {
      if (r || !section.current) return;
      let burst = false;
      let cast = false;
      let world = false;
      const setWorld = (on: boolean) => {
        if (on === world) return;
        world = on;
        window.dispatchEvent(new CustomEvent("ap:world", { detail: on }));
      };
      const split = name.current
        ? SplitText.create(name.current, { type: "chars", charsClass: "inline-block" })
        : null;
      const rest = copy.current
        ? Array.from(copy.current.children).filter((c) => c !== name.current)
        : [];
      gsap.set(runway.current, { height: "40svh" });
      const dive = { k: 0, m: 0, h: 0 };
      let moonLoaded = false;
      const root = document.documentElement;
      const fly = () => {
        const eng = engine.current;
        const st = stage.current;
        if (eng && !moonLoaded) {
          moonLoaded = true;
          eng.loadMoon("/images/blood-moon.webp");
        }
        if (!st) return;
        // where the moon sits on screen: the canvas center, at a size that fits
        const r = st.getBoundingClientRect();
        const cssScale = r.width / Math.max(1, st.offsetWidth);
        const landscape = st.offsetWidth > st.offsetHeight;
        const relPx = (landscape ? st.offsetHeight / 2.55 : st.offsetWidth / 2) * cssScale;
        const d = Math.min(window.innerWidth * 0.95, window.innerHeight * 0.74);
        const size = d / 2 / relPx;
        eng?.setZoom(Math.exp(Math.log(40) * dive.k));
        eng?.setMoon(dive.m, size * (0.55 + 0.45 * dive.m));
        root.style.setProperty("--ap-moon-x", `${(r.left + r.width / 2).toFixed(1)}px`);
        root.style.setProperty("--ap-moon-y", `${(r.top + r.height / 2).toFixed(1)}px`);
        root.style.setProperty("--ap-moon-d", `${d.toFixed(1)}px`);
        root.style.setProperty("--ap-moon-o", dive.h.toFixed(3));
      };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section.current,
          start: "top top",
          end: () => `+=${Math.round(window.innerHeight * 1.2)}`,
          pin: true,
          pinSpacing: false,
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress;
            if (!burst && p > 0.04 && self.direction > 0) {
              burst = true;
              crows.current?.burst(0.5, 0.48);
            }
            if (p < 0.01) burst = false;
            // the tomoe spin up as you fall toward the pupil
            engine.current?.setSpinSpeed(1 + Math.min(1, p / 0.3) * 1.5);
            if (!cast && p > 0.2 && self.direction > 0) {
              cast = true;
              engine.current?.glitch();
            }
            if (p < 0.1) cast = false;
            setWorld(p > 0.55);
          },
        },
      });
      tl.to(cue.current, { autoAlpha: 0, duration: 0.06 }, 0)
        // letterbox: the frame goes cinematic
        .fromTo(
          bars.current?.children ?? [],
          { scaleY: 0 },
          { scaleY: 1, duration: 0.16, ease: "power2.out" },
          0
        )
        // the name breaks apart from the middle out
        .to(
          split?.chars ?? [],
          {
            yPercent: -130,
            rotateX: -75,
            autoAlpha: 0,
            duration: 0.16,
            ease: "power2.in",
            stagger: { each: 0.008, from: "center" },
          },
          0.02
        )
        .to(rest, { autoAlpha: 0, y: -36, duration: 0.16, stagger: 0.02, ease: "power2.in" }, 0)
        // a slow push, then the fall into the pupil
        .to(stage.current, { scale: 1.18, duration: 0.14, ease: "power1.out" }, 0)
        // the camera recenters on the pupil, so the fall lands where the pupil opens
        .to(
          stage.current,
          {
            y: () => {
              const el = stage.current;
              return el ? window.innerHeight * 0.48 - (el.offsetTop + el.offsetHeight / 2) : 0;
            },
            duration: 0.3,
            ease: "power2.inOut",
          },
          0
        )
        // the fall: the camera flies into the pupil (the glyphs keep their size,
        // the eye grows under them), and in the pupil's dark the blood moon forms
        // out of glyphs, then resolves into the real moon the page lands on
        .to(dive, { k: 1, duration: 0.42, ease: "power2.in", onUpdate: fly }, 0.08)
        // the sky's own moon sets, so only one moon is ever on screen
        .to(section.current?.querySelector(".ap-moon") ?? [], { autoAlpha: 0, duration: 0.12 }, 0.2)
        .to(dive, { m: 1, duration: 0.22, ease: "power1.inOut", onUpdate: fly }, 0.34)
        .to(dive, { h: 1, duration: 0.1, ease: "power1.inOut", onUpdate: fly }, 0.56)
        .to(scene.current, { autoAlpha: 0, duration: 0.12 }, 0.6)
        .to(bars.current?.children ?? [], { scaleY: 0, duration: 0.2, ease: "power2.inOut" }, 0.62)
        .set({}, {}, 1);
      return () => {
        setWorld(false);
        engine.current?.setSpinSpeed(1);
        engine.current?.setZoom(1);
        engine.current?.setMoon(0);
        root.style.setProperty("--ap-moon-o", "0");
        tl.scrollTrigger?.kill();
        tl.kill();
        split?.revert();
        gsap.set(runway.current, { clearProps: "height" });
      };
    },
    { scope: section }
  );

  return (
    <>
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
              onMode={(m) => {
                setReady(m === "webgl");
                setStillEye(m === "unsupported");
              }}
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
          <h1
            ref={name}
            className="font-headline [perspective:700px] text-[clamp(60px,10vw,168px)] leading-[0.86] font-extrabold tracking-[-0.05em] [font-stretch:112%] [text-shadow:0_4px_40px_rgba(0,0,0,0.65)]"
          >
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
          {stillEye ? null : (
            <>
              <span className="text-ember-text" data-testid="hero-eye">
                {SHARINGAN_LINE.includes(eye)
                  ? String(SHARINGAN_LINE.indexOf(eye) + 1).padStart(2, "0")
                  : "??"}{" "}
                / {String(SHARINGAN_LINE.length).padStart(2, "0")} · {EYE_NAMES[eye]}
              </span>
              <span>Click the eye to evolve</span>
            </>
          )}
          <button
            type="button"
            onClick={() => scrollToId("about")}
            className="pointer-events-auto mt-2 inline-flex items-center gap-2 text-ink-muted transition-colors hover:text-ember-text"
            aria-label="Scroll to about"
          >
            Scroll <ArrowDown className={cn("size-3.5", !reduced && "animate-bounce")} />
          </button>
        </div>

        {/* letterbox bars for the dive */}
        <div ref={bars} aria-hidden className="pointer-events-none absolute inset-0 z-40">
          <span className="absolute inset-x-0 top-0 h-[11svh] origin-top scale-y-0 bg-black" />
          <span className="absolute inset-x-0 bottom-0 h-[11svh] origin-bottom scale-y-0 bg-black" />
        </div>
      </section>
      {/* the dive's runway: room for it to play before the page rises (sized only while the dive runs) */}
      <div ref={runway} aria-hidden className="h-0" />
    </>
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

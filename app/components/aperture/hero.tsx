"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Github, Linkedin, Mail } from "lucide-react";
import { profile } from "@/data/profile";
import { scrollToId } from "@/lib/utils";
import { gsap } from "@/lib/gsap";
import { EYE_NAMES, FramekindEye } from "../eye/framekind-eye";
import type { FramekindEyeEngine } from "../eye/framekind/engine";
import { useMotionGSAP } from "../ds/use-motion";
import { PillLink } from "../ds/pill-link";
import { Crows, type CrowsApi } from "./crows";
import { HeroAtmosphere } from "./atmosphere";

/** The Sharingan line: 1, 2, 3 tomoe, the Mangekyō forms, then Rinne Sharingan. */
const SHARINGAN_LINE = [0, 1, 2, 3, 4, 5, 6, 13];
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
  const [eye, setEye] = useState(3);
  // "unsupported" = no WebGL2: the eye is a still drawing, so it can't be clicked or counted.
  const [stillEye, setStillEye] = useState(false);

  // Every secret found: the eye turns to the Rinnegan, the one eye the line skips.
  useEffect(() => {
    const unlock = () => engine.current?.jumpToEye(12, true);
    window.addEventListener("secrets:complete", unlock);
    return () => window.removeEventListener("secrets:complete", unlock);
  }, []);

  // Scroll dive, shot by shot: letterbox bars close in, the name contracts
  // toward the pupil, the eye pushes in and spins up, glitches as the genjutsu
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
      const rest = copy.current
        ? Array.from(copy.current.children).filter((c) => c !== name.current)
        : [];
      gsap.set(runway.current, { height: "40svh" });
      const dive = { k: 0, m: 0, h: 0 };
      const words = Array.from(name.current?.querySelectorAll<HTMLElement>("[data-word]") ?? []);
      const paths: { x: number; y: number }[] = [];
      let moonLoaded = false;
      const moon = document.querySelector<HTMLElement>(".ap-lunar-disc");
      // The stage has reached its final position before the moon becomes
      // visible. Record that landing once instead of sampling the transformed
      // canvas on every tween update or invalidating the entire document.
      let size = 1;
      const measure = () => {
        const st = stage.current;
        if (!st || !moon) return;
        // Measure layout coordinates, which don't include the current tween.
        // Both words converge on the same pupil even if the name wraps.
        const title = name.current;
        const block = copy.current;
        if (title && block) {
          words.forEach((word, i) => {
            paths[i] = {
              x: block.offsetWidth / 2 - title.offsetLeft - word.offsetLeft - word.offsetWidth / 2,
              y: window.innerHeight * 0.48 - block.offsetTop - title.offsetTop - word.offsetTop - word.offsetHeight / 2,
            };
          });
        }
        const width = st.offsetWidth;
        const height = st.offsetHeight;
        const radius = (width > height ? height / 2.55 : width / 2) * 1.18;
        const diameter = Math.min(window.innerWidth * 0.95, window.innerHeight * 0.74);
        size = diameter / 2 / Math.max(1, radius);
        moon.style.setProperty("--ap-moon-y", `${window.innerHeight * 0.48}px`);
        moon.style.setProperty("--ap-moon-d", `${diameter}px`);
      };
      measure();
      const fly = () => {
        const eng = engine.current;
        if (eng && !moonLoaded) {
          moonLoaded = true;
          eng.loadMoon("/images/blood-moon.webp");
        }
        eng?.setZoom(Math.exp(Math.log(40) * dive.k));
        eng?.setMoon(dive.m, size * (0.55 + 0.45 * dive.m));
        moon?.style.setProperty("--ap-moon-o", dive.h.toFixed(3));
      };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section.current,
          start: "top top",
          end: () => `+=${Math.round(window.innerHeight * 1.2)}`,
          pin: true,
          pinSpacing: false,
          scrub: true,
          invalidateOnRefresh: true,
          onRefresh: measure,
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
        // The lens pulls both words together as the eye moves forward.
        // Keep the silhouette intact until the pull is under way.
        .to(
          words,
          {
            x: (i) => paths[i].x,
            y: (i) => paths[i].y,
            scale: 0.025,
            duration: 0.25,
            ease: "power2.in",
          },
          0.035
        )
        .to(words, { autoAlpha: 0, duration: 0.12, ease: "power1.inOut" }, 0.15)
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
        moon?.style.removeProperty("--ap-moon-o");
        tl.scrollTrigger?.kill();
        tl.kill();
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
              eye={3}
              sequence={SHARINGAN_LINE}
              onEyeChange={(e) => setEye(e)}
              onMode={(m) => {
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
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-linear-to-t from-obsidian via-obsidian/90 to-transparent"
          />

          <Crows ref={crows} className="absolute inset-0 z-20" />
        </div>

        <div
          ref={copy}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto max-w-6xl px-5 pb-10 sm:px-8 sm:pb-14 lg:pb-16"
        >
          <div aria-hidden className="ap-sound-cue">
            <span className="ap-sound-invite">
              <svg viewBox="0 0 35 18" width="35" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <path d="M1 9h6m4-2v4m4-8v12m4-14v16m4-12v8m4-5v2m4-1h3" />
              </svg>
              <span className="pointer-fine:hidden">Tap for sound</span>
              <span className="hidden pointer-fine:inline">Click for sound</span>
            </span>
          </div>
          <h1
            ref={name}
            aria-label="Amir Shetaia"
            className="relative font-headline text-[clamp(60px,10vw,168px)] leading-[0.86] font-extrabold tracking-[-0.05em] [font-stretch:112%] [text-shadow:0_4px_40px_rgba(0,0,0,0.65)]"
          >
            <span aria-hidden data-word className="inline-block">Amir</span>{" "}
            <span aria-hidden data-word className="inline-block text-ember">Shetaia</span>
          </h1>
          <p className="mt-5 font-headline text-[clamp(19px,2vw,28px)] leading-tight font-semibold tracking-[-0.01em] text-ink">
            Senior Software Engineer <span className="text-ink-muted">at</span> AMD
          </p>
          <p className="mt-2 max-w-xl text-[16px] leading-snug text-ink-muted sm:text-[18px]">
            GPU drivers for ROCm. Deterministic solvers. Reproducible results.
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
            Scroll <ArrowDown className="size-3.5" />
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

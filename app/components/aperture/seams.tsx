"use client";

import { useRef } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";
import { passage } from "./passage";
import { aperture, irisFlight, portraitGrains, portraitMask } from "./iris-flight";
import { eyeDive, PUPIL_CLOSED } from "./about-story";

// The last small viewport of every story belongs to the shared iris.
// Stages are h-lvh, so this tracks Safari's toolbar as it retracts.
export function storyEnd(el: HTMLElement) {
  return () =>
    `bottom ${el.querySelector<HTMLElement>("[data-dive-out]")?.offsetHeight || window.innerHeight}px`;
}

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Of the portal candidates, the one the eye is on: near the middle of the
 * screen and big (the plate on top, the chip the camera ends on, the cover
 * in the iris), not a far-off chip that happens to sit near the middle. */
function pickPortal(out: HTMLElement): HTMLElement | null {
  const W = window.innerWidth;
  const H = window.innerHeight;
  // "a || b": try the portals named by a first, then b (an eye where the
  // portrait is on screen, else the cursor)
  for (const sel of (out.dataset.portalSel || "[data-portal]").split("||")) {
    let el: HTMLElement | null = null;
    let best = Infinity;
    out.querySelectorAll<HTMLElement>(sel.trim()).forEach((c) => {
      const b = c.getBoundingClientRect();
      if (b.width < 4 || b.height < 4 || b.width > W * 1.2 || b.height > H * 1.2) return;
      // it has to be in view: the camera can't fall into what you can't see
      if (b.right < 0 || b.left > W || b.bottom < 0 || b.top > H) return;
      // a stack names its top as the last match
      if (out.dataset.portalPick === "last") {
        el = c;
        return;
      }
      const d =
        (Math.hypot(b.left + b.width / 2 - W / 2, b.top + b.height / 2 - H / 2) + W * 0.1) /
        Math.sqrt(b.width * b.height);
      if (d < best) {
        best = d;
        el = c;
      }
    });
    if (el) return el;
  }
  return null;
}

// Animated targets (including the portrait pan) settle at the start of
// the cut. Sample once there and reuse the same focus when reversing.
function focus(stage: HTMLElement) {
  const box = pickPortal(stage)?.getBoundingClientRect();
  return box
    ? {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        size: Math.min(box.width, box.height),
      }
    : { x: window.innerWidth / 2, y: window.innerHeight / 2, size: 32 };
}

export function Seams() {
  const layer = useRef<HTMLCanvasElement>(null);
  useMotionGSAP(({ reduced }) => {
    const iris = layer.current;
    if (reduced || !iris) return;
    const field = passage(iris);
    const light = iris.getContext("2d");
    const html = document.documentElement;
    html.setAttribute("data-seams", "");

    // React switches the plain lists to pinned scenes on hydration.
    const stages: HTMLElement[] = [];
    const captions = new Map<HTMLElement, HTMLElement>();
    const scenes: string[] = [];
    const variants: number[] = [];
    const cuts: ScrollTrigger[] = [];
    const portrait = document.querySelector<HTMLElement>("[data-portrait]");
    const photo = portrait?.querySelector("img");
    let grains: ReturnType<typeof portraitGrains> = [];
    const sample = () => { if (photo) grains = portraitGrains(photo); };
    if (photo?.complete) sample();
    else photo?.addEventListener("load", sample, { once: true });
    const origins = new Map<HTMLElement, ReturnType<typeof focus>>();
    const previous = new Map<HTMLElement, string>();
    const ridge = document.querySelector<HTMLElement>(".ap-ridge > div");
    const vortex = document.querySelector<HTMLElement>("#games [data-dive-out]");
    const signoff = document.querySelector<HTMLElement>(".ap-signoff");
    function paint() {
      if (!iris) return;
      let active = false;
      const yScroll = window.scrollY;
      const progress = cuts.map(({ start, end }) =>
        Math.max(0, Math.min(1, (yScroll - start) / (end - start)))
      );
      stages.forEach((stage, i) => {
        const enter = progress[i - 1] ?? 1;
        const leave = progress[i] ?? 0;
        const key = `${enter}/${leave}`;
        const diving = leave > 0 && leave < 1;
        if (diving) active = true;
        if (previous.get(stage) === key) return;
        previous.set(stage, key);
        // Keep a single readable caption under the traveling iris. The
        // optical edge can cross two diagrams but should never splice words.
        const caption = captions.get(stage);
        if (caption) {
          const read = ss(0.39, 0.68, enter) * (1 - ss(0.08, 0.29, leave));
          caption.style.opacity = read === 1 ? "" : String(read);
          caption.style.translate = read === 1 ? "" : `0 ${(1 - read) * (leave > 0 ? -12 : 12)}px`;
        }
        const throughEye = i === 0 && portrait;
        const last = i === stages.length - 1;
        if (!caption && i > 0 && !last) {
          // Words never cross words: the outgoing scene's copy is gone before
          // the incoming scene's copy starts to develop. Figures still blend.
          const copy = (i === 1 ? 1 : ss(0.3, 0.55, enter)) * (1 - ss(0.04, 0.28, leave));
          if (copy === 1) stage.style.removeProperty("--seam-copy");
          else stage.style.setProperty("--seam-copy", copy.toFixed(3));
        }
        if (last && signoff && ridge) {
          // Keep the ridge's permanent top and bottom feathering. Only
          // expose the lunar texture once the foreground cover has cleared.
          const reveal = ss(0.26, 0.9, enter);
          ridge.style.setProperty("--iris-open", `${reveal * 21}%`);
          ridge.style.opacity = String(ss(0.16, 0.63, enter));
          signoff.style.opacity = String(ss(0.43, 0.88, enter));
        }
        if (stage === vortex) {
          // Let the cover clear first. The vortex climbs toward the moon
          // while the landscape is held still by the sticky track.
          const lift = ss(0.06, 0.63, leave);
          stage.style.setProperty("--shelf-ink", String(1 - ss(0.02, 0.28, leave)));
          stage.style.setProperty("--vortex-lift", String(lift));
        }
        const arrive =
          i === 1 || last ? 1 : ss(0, 0.16, enter);
        const depart = throughEye ? Number(leave >= PUPIL_CLOSED)
          : scenes[i] === "games" ? ss(0.21, 0.63, leave)
          : ss(0.78, 1, leave);
        const alpha = arrive * (1 - depart);
        stage.style.opacity = alpha === 1 ? "" : String(alpha);
        if (!diving && (enter === 0 || enter === 1)) stage.style.maskImage = "";
        const away = enter < 0.5 || leave > 0.5;
        stage.style.pointerEvents = away ? "none" : "";
        // pointer-events:none on the stage does not reach children that turn
        // it back on (the game covers do), so a scene still fading in or out
        // took clicks through the one on screen. Inert shuts the whole stage.
        if (stage.inert !== away) stage.inert = away;
        if (i === 1) {
          const pupil = origins.get(stages[0]);
          const { inner, outer } = aperture(surface.w, surface.h, enter);
          stage.style.maskImage = enter >= 0.82 ? ""
            : !pupil || !outer ? "linear-gradient(transparent, transparent)"
            : `radial-gradient(circle at ${pupil.x - surface.left}px ${pupil.y}px, black ${inner}px, transparent ${outer}px)`;
          if (enter < 0.96) {
            stage.style.setProperty("--die-read", `inset(0 0 ${100 * (1 - ss(0.78, 0.96, enter))}% 0)`);
          } else stage.style.removeProperty("--die-read");
          // One camera move: the first die is born in the pupil the vortex
          // closed on and travels out to its resting place as the iris
          // opens, so the opening never shows an empty patch of sky.
          const iso = stage.querySelector<HTMLElement>(".ap-die-iso");
          const lead = stage.querySelector<HTMLElement>("[data-lead]");
          if (iso) {
            const travel = ss(0.6, 0.95, enter);
            // the lead joins the die to its copy at rest; mid-flight it would float
            if (lead) lead.style.visibility = travel < 1 && enter > 0 ? "hidden" : "";
            if (!pupil || travel === 1 || enter === 0) {
              iso.style.translate = iso.style.scale = "";
            } else {
              rest ??= { x: iso.offsetLeft, y: iso.offsetTop };
              const k = 1 - travel;
              iso.style.translate = `${((pupil.x - surface.left - rest.x) * k).toFixed(1)}px ${((pupil.y - rest.y) * k).toFixed(1)}px`;
              iso.style.scale = (0.22 + 0.78 * travel).toFixed(3);
            }
          }
        }
        if (throughEye && !diving) {
          portrait.style.removeProperty("--iris-mask");
          if (leave === 1) eyeDive.set(portrait, 1);
          else eyeDive.delete(portrait);
          stage.style.removeProperty("--about-ink");
        }
        if (diving) {
          let origin = origins.get(stage);
          if (!origin) {
            origin = focus(stage);
            origins.set(stage, origin);
          }
          const next = stages[i + 1];

          if (throughEye) {
            eyeDive.set(portrait, leave);
            if (leave > 0.16 && leave < PUPIL_CLOSED) {
              portrait.style.setProperty("--iris-mask", portraitMask(origin.size / 0.036, leave));
            } else portrait.style.removeProperty("--iris-mask");
            stage.style.setProperty("--about-ink", String(1 - ss(0, 0.17, leave)));
            if (light) irisFlight(light, origin, grains, leave);
            iris.style.opacity = String(ss(0.07, 0.22, leave) * (1 - ss(0.79, 0.95, leave)));
          } else {
            const scene = scenes[i];
            const intensity = ss(0, 0.34, leave) * (1 - ss(0.6, 1, leave));
            const edge = field.draw(scene, leave, origin, variants[i]);
            if (scene === "games") {
              // A fling can skip the last frame of the incoming wipe.
              stage.style.maskImage = "";
            } else {
              stage.style.maskImage = edge.outgoing;
              next.style.maskImage = edge.incoming;
            }
            iris.style.opacity = String(intensity);
          }
        }
      });
      if (!active) iris.style.opacity = "0";
    }

    const surface = { w: 0, h: 0, left: 0 };
    // the first die's resting point inside the Skills stage (layout space)
    let rest: { x: number; y: number } | undefined;
    const measure = () => {
      rest = undefined;
      // The light layer covers the large viewport: on iPhone the toolbar
      // retracts mid-scroll, and a layer sized to the small viewport left a
      // hard-edged band of brighter sky under it during every cut.
      surface.w = window.innerWidth;
      surface.h = Math.max(iris.offsetHeight, stages[0]?.offsetHeight || 0, window.innerHeight);
      field.resize(surface.w, surface.h);
      origins.clear();
      previous.clear();
      surface.left = (surface.w - (stages[1]?.offsetWidth ?? surface.w)) / 2;
    };
    const frame = requestAnimationFrame(() => {
      stages.push(
        ...document.querySelectorAll<HTMLElement>("main [data-dive-out], main [data-dive-in]")
      );
      for (const stage of stages.slice(0, -1)) {
        const caption = stage.querySelector<HTMLElement>(".ap-case-copy");
        if (caption) captions.set(stage, caption);
        const runway = stage.parentElement!.parentElement!;
        const id = stage.closest("section")?.id || "";
        variants.push(scenes.filter((s) => s === id).length);
        scenes.push(id);
        cuts.push(
          ScrollTrigger.create({
            trigger: runway,
            start: storyEnd(runway),
            end: "bottom top",
          })
        );
      }
      measure();
      paint();
      ScrollTrigger.addEventListener("refreshInit", measure);
      ScrollTrigger.addEventListener("refresh", paint);
      window.addEventListener("scroll", paint, { passive: true });
    });
    return () => {
      photo?.removeEventListener("load", sample);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", paint);
      ScrollTrigger.removeEventListener("refreshInit", measure);
      ScrollTrigger.removeEventListener("refresh", paint);
      cuts.forEach((cut) => cut.kill());
      captions.forEach((caption) => {
        caption.style.opacity = caption.style.translate = "";
      });
      for (const stage of stages) {
        stage.style.removeProperty("--seam-copy");
        stage.style.removeProperty("--die-read");
        const iso = stage.querySelector<HTMLElement>(".ap-die-iso");
        if (iso) iso.style.translate = iso.style.scale = "";
        stage.querySelector<HTMLElement>("[data-lead]")?.style.removeProperty("visibility");
        stage.style.maskImage =
          stage.style.opacity =
          stage.style.pointerEvents =
            "";
        stage.inert = false;
      }
      if (portrait) {
        eyeDive.delete(portrait);
        portrait.style.removeProperty("--iris-mask");
        stages[0]?.style.removeProperty("--about-ink");
      }
      if (ridge) {
        ridge.style.opacity = "";
        ridge.style.removeProperty("--iris-open");
      }
      if (signoff) signoff.style.opacity = "";
      vortex?.style.removeProperty("--shelf-ink");
      vortex?.style.removeProperty("--vortex-lift");
      iris.width = iris.height = 0;
      iris.style.opacity = "";
      html.removeAttribute("data-seams");
    };
  });

  return <canvas ref={layer} className="ap-passage" aria-hidden width={0} height={0} />;
}

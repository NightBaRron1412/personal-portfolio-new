"use client";

import { ScrollTrigger, gsap } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";

/**
 * Seams between sections, done the way the hero falls through the pupil
 * into the moon: the camera dives into one thing in the scene you are in (a
 * die, a chip, the cover in the iris), and the next scene is already alive
 * inside it. The dive is a steady exponential zoom (constant felt speed),
 * the portal recenters as you fall, and when it fills the screen the next
 * scene is simply there, pinned. Nothing scrolls between them.
 *
 * Wiring, in the components themselves:
 * - data-dive-out on the last pinned stage of a section, holding one element
 *   with data-portal (or naming one with data-portal-sel, read when the dive
 *   starts, for portals that change, like the front cover);
 * - data-dive-in on the first pinned stage of the next section.
 * A pair only joins when the out stage's runway ends the section and the in
 * stage's runway starts the next one; otherwise that boundary is left alone.
 *
 * Timing: the next section is pulled up under the one before it by one
 * screen plus LEAD, so the scene being left stays pinned for the whole dive
 * while the next stage rises into place and pins only for the dive's last
 * LEAD screens. Its own story (which starts when it pins) is therefore barely
 * begun on landing; its runway grows by LEAD to keep that story's length.
 */
const DIVE = 1.1; // the dive, in screens of scroll
const LEAD = 0.25; // how much of the dive the next stage is already pinned for

/**
 * The end of a pinned scene's own story. A scene that is dived out of gets a
 * tail of runway for the dive (data-dive-tail, in px); its story must be over
 * before that tail starts, so it ends that much before the runway does.
 */
export function storyEnd(runwayEl: HTMLElement) {
  return () => `bottom ${window.innerHeight + Number(runwayEl.dataset.diveTail || 0)}px`;
}

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Box = { cx: number; cy: number; w: number; h: number };

function runway(stage: HTMLElement) {
  return stage.parentElement as HTMLElement;
}

/** Of the portal candidates, the one the eye is on: near the middle of the
 * screen and big (the plate on top, the chip the camera ends on, the cover
 * in the iris), not a far-off chip that happens to sit near the middle. */
function pickPortal(out: HTMLElement): HTMLElement | null {
  const W = window.innerWidth;
  const H = window.innerHeight;
  let el: HTMLElement | null = null;
  let best = Infinity;
  out.querySelectorAll<HTMLElement>(out.dataset.portalSel || "[data-portal]").forEach((c) => {
    const b = c.getBoundingClientRect();
    if (b.width < 4 || b.height < 4 || b.width > W * 1.2 || b.height > H * 1.2) return;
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
  return el;
}

export function Seams() {
  useMotionGSAP(({ reduced }) => {
    if (reduced) return;
    const html = document.documentElement;
    html.setAttribute("data-seams", "");

    const sections = Array.from(document.querySelectorAll<HTMLElement>("main section[data-shot]"));
    const cleanups: (() => void)[] = [];

    for (let i = 0; i + 1 < sections.length; i++) {
      const A = sections[i];
      const B = sections[i + 1];
      // stages are looked up again on every refresh: some sections mount late
      let out: HTMLElement | null = null;
      let inn: HTMLElement | null = null;
      let sky: HTMLElement | null = null;
      let joined = false;
      let grown: HTMLElement | null = null;
      let grownWas = ""; // its own inline height (React may have set one)
      let tailed: HTMLElement | null = null; // the out stage's runway, given a tail
      let tailedWas = "";

      // dive state, set when a dive starts and dropped when it resets
      let portal: HTMLElement | null = null;
      let origin: { x: number; y: number } | null = null; // out stage's untransformed corner
      let start: Box | null = null; // portal where the dive began
      let last: { z: number; tx: number; ty: number; u: Box } | null = null;
      let box: Box | null = null; // the next stage, untransformed
      let fades: HTMLElement[] = []; // captions and HUD of the scene being left

      const reset = () => {
        fades.forEach((f) => (f.style.opacity = ""));
        fades = [];
        portal = null;
        origin = null;
        start = null;
        last = null;
        box = null;
        if (out) {
          out.style.transform = "";
          out.style.transformOrigin = "";
          out.style.opacity = "";
          out.style.visibility = "";
        }
        if (inn) {
          inn.style.transform = "";
          inn.style.transformOrigin = "";
          inn.style.clipPath = "";
          inn.style.opacity = "";
        }
        if (sky) sky.style.opacity = "0";
      };

      // join only where the runways meet: the out stage's runway ends its
      // section and the in stage's runway opens the next one. Checked on
      // every refresh, since stages grow once their motion starts.
      const joint = () => {
        // a culled section (phones) has no layout to read: keep what we had
        if (A.hasAttribute("data-cull") || B.hasAttribute("data-cull")) return;
        reset();
        const outs = A.querySelectorAll<HTMLElement>("[data-dive-out]");
        out = outs[outs.length - 1] ?? null;
        const nextIn = B.querySelector<HTMLElement>("[data-dive-in]");
        if (nextIn !== inn) {
          sky?.remove();
          sky = null;
          inn = nextIn;
        }
        joined = false;
        B.removeAttribute("data-dive-b");
        if (grown) {
          grown.style.height = grownWas;
          grown = null;
        }
        B.style.marginTop = "";
        if (tailed) {
          tailed.style.height = tailedWas;
          delete tailed.dataset.diveTail;
          tailed = null;
        }
        if (!out || !inn) return;
        const ra = runway(out).getBoundingClientRect();
        const rb = runway(inn).getBoundingClientRect();
        const a = A.getBoundingClientRect();
        const b = B.getBoundingClientRect();
        if (Math.abs(ra.bottom - a.bottom) < 8 && Math.abs(rb.top - b.top) < 8) {
          joined = true;
          B.setAttribute("data-dive-b", "");
          // the next stage's own story starts during the dive (it is alive
          // inside the portal); its runway grows by the dive so that story
          // keeps its full length after landing
          grown = runway(inn);
          grownWas = grown.style.height;
          grown.style.height = `${rb.height + window.innerHeight * LEAD}px`;
          B.style.marginTop = `${-window.innerHeight * (1 + LEAD)}px`;
          // the scene being left finishes its own story first, then holds
          // still for the dive: its runway gets a tail as long as the dive
          tailed = runway(out);
          tailedWas = tailed.style.height;
          const tail = window.innerHeight * DIVE;
          tailed.style.height = `${ra.height + tail}px`;
          tailed.dataset.diveTail = String(tail);
          if (!sky) {
            // the next scene's own sky, so the scene being left never shows
            // through it; it hands over to the real sky as the dive lands
            sky = document.createElement("div");
            sky.className = "ap-dive-sky";
            sky.setAttribute("aria-hidden", "true");
            inn.prepend(sky);
          }
        }
      };
      ScrollTrigger.addEventListener("refreshInit", joint);
      joint();
      cleanups.push(() => {
        ScrollTrigger.removeEventListener("refreshInit", joint);
        reset();
        sky?.remove();
        if (grown) grown.style.height = grownWas;
        if (tailed) {
          tailed.style.height = tailedWas;
          delete tailed.dataset.diveTail;
        }
        B.style.marginTop = "";
        B.removeAttribute("data-dive-b");
      });

      const apply = (k: number) => {
        if (!joined || !out || !inn) return;
        if (k <= 0) {
          reset();
          // the next stage waits, unseen, under this one
          inn.style.opacity = "0";
          return;
        }
        const W = window.innerWidth;
        const H = window.innerHeight;
        if (!portal) {
          out.style.transform = "";
          inn.style.transform = "";
          inn.style.clipPath = "";
          portal = pickPortal(out);
          if (!portal) return;
          fades = Array.from(out.querySelectorAll<HTMLElement>("[data-dive-fade]"));
          const o = out.getBoundingClientRect();
          origin = { x: o.left, y: o.top };
          const n = inn.getBoundingClientRect();
          box = { cx: n.left + n.width / 2, cy: n.height / 2, w: n.width, h: n.height };
        }
        if (!origin || !box) return;
        // the next stage rises with its runway until it pins at the top
        const by = Math.max(0, runway(inn).getBoundingClientRect().top) + box.cy;
        // where the portal is now, undoing last frame's camera: the scene
        // keeps moving during the dive (the board's camera, the stack turning)
        const r = portal.getBoundingClientRect();
        let u: Box;
        if (r.width < 1 || r.height < 1) {
          if (!last) return;
          u = last.u;
        } else if (last) {
          u = {
            cx: (r.left + r.width / 2 - origin.x - last.tx) / last.z + origin.x,
            cy: (r.top + r.height / 2 - origin.y - last.ty) / last.z + origin.y,
            w: r.width / last.z,
            h: r.height / last.z,
          };
        } else {
          u = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
        }
        if (!start) start = u;
        const bw = Math.max(box.w, W);
        const bh = Math.max(box.h, H);
        // a steady exponential fall until the next scene, fitted inside the
        // portal, fills the screen
        const end = Math.max(1, Math.max(bw / u.w, bh / u.h));
        const z = Math.exp(Math.log(end) * k);
        // the portal drifts to the middle of the screen as we fall
        const m = ss(0, 0.75, k);
        const px = start.cx + (W / 2 - start.cx) * m;
        const py = start.cy + (H / 2 - start.cy) * m;
        // screen = origin + (x - origin) * z + t, solved so the portal sits at px, py
        const tx = px - origin.x - (u.cx - origin.x) * z;
        const ty = py - origin.y - (u.cy - origin.y) * z;
        last = { z, tx, ty, u };
        out.style.transformOrigin = "0 0";
        out.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${z.toFixed(4)})`;
        out.style.opacity = String(1 - ss(0.82, 0.97, k));
        // words don't survive a fall: the scene's captions go first
        const fo = String(1 - ss(0, 0.3, k));
        fades.forEach((f) => (f.style.opacity = fo));
        out.style.visibility = k >= 0.999 ? "hidden" : "";
        // the next scene, whole and small, inside the portal
        const pw = u.w * z;
        const ph = u.h * z;
        const s = Math.min(1, Math.min(pw / bw, ph / bh));
        inn.style.opacity = String(ss(0, 0.08, k));
        if (sky) sky.style.opacity = String(1 - ss(0.9, 1, k));
        if (k >= 0.999) {
          inn.style.transform = "";
          inn.style.clipPath = "";
          return;
        }
        inn.style.transformOrigin = "50% 50%";
        inn.style.transform = `translate3d(${(px - box.cx).toFixed(2)}px, ${(py - by).toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
        // clipped to the portal (in the stage's own, unscaled units)
        const ix = (box.w - pw / s) / 2;
        const iy = (box.h - ph / s) / 2;
        const rad = Math.max(0, 10 * (1 - k)) / s;
        inn.style.clipPath = `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${rad.toFixed(1)}px)`;
      };

      const st = ScrollTrigger.create({
        trigger: B,
        start: () => `top ${window.innerHeight * (DIVE - LEAD)}px`,
        end: () => `+=${window.innerHeight * DIVE}`,
        scrub: 0.5,
        animation: gsap.to({ k: 0 }, {
          k: 1,
          ease: "none",
          onUpdate() {
            apply((this.targets()[0] as { k: number }).k);
          },
        }),
        onRefresh: (self) => apply(self.progress),
      });
      cleanups.push(() => st.kill());
    }

    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      cancelAnimationFrame(raf);
      cleanups.forEach((c) => c());
      html.removeAttribute("data-seams");
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  });

  return null;
}

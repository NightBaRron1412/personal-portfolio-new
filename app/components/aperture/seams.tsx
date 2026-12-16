"use client";

import { ScrollTrigger, gsap } from "@/lib/gsap";
import { useEffect, useRef } from "react";
import { useLenis } from "../ds/smooth-scroll";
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
export function storyEnd(el: HTMLElement) {
  // el is the runway, or a box that ends with it
  const tail = () =>
    el.dataset.diveTail ?? el.querySelector<HTMLElement>("[data-dive-tail]")?.dataset.diveTail;
  return () => `bottom ${window.innerHeight + Number(tail() || 0)}px`;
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

/**
 * Where a portal really is on screen. getBoundingClientRect is wrong in
 * Safari for anything inside a 3D scene (the die face, a chip lid on the
 * tilted board, a cover in the vortex: off by a third of the screen on an
 * iPhone), which sent the camera diving at the wrong spot. Hit-testing is
 * right everywhere, so the box is refined by probing a grid around it.
 */
function where(el: HTMLElement): Box {
  const r = el.getBoundingClientRect();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const x0 = Math.max(0, r.left - r.width);
  const x1 = Math.min(W - 1, r.right + r.width);
  const y0 = Math.max(0, r.top - r.height * 1.5);
  const y1 = Math.min(H - 1, r.bottom + r.height * 1.5);
  const N = 14;
  let l = Infinity;
  let t = Infinity;
  let rr = -Infinity;
  let b = -Infinity;
  let hits = 0;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const x = x0 + ((x1 - x0) * i) / N;
      const y = y0 + ((y1 - y0) * j) / N;
      // the whole stack under the point: captions often lie over the portal
      if (!document.elementsFromPoint(x, y).some((h) => el.contains(h))) continue;
      hits++;
      l = Math.min(l, x);
      rr = Math.max(rr, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
  }
  if (hits >= 6) {
    // the probes land inside the edges: widen by half a step
    const sx = (x1 - x0) / N / 2;
    const sy = (y1 - y0) / N / 2;
    return { cx: (l + rr) / 2, cy: (t + b) / 2, w: rr - l + 2 * sx, h: b - t + 2 * sy };
  }
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
}

/** The stage that follows `out` in the page and is tagged to be dived into. */
function nextIn(out: HTMLElement): HTMLElement | null {
  for (const c of document.querySelectorAll<HTMLElement>("main [data-dive-in]")) {
    if (c !== out && out.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) return c;
  }
  return null;
}

/** What moves up under the scene being left: the in stage's runway, or the
 * outermost box around it (its section) that does not also hold the out stage. */
function pullOf(out: HTMLElement, inRunway: HTMLElement) {
  let p = inRunway;
  while (p.parentElement && !p.parentElement.contains(out)) p = p.parentElement;
  return p;
}

/**
 * One seam, keyed by the stage being left. Its next stage is looked up on
 * every refresh, since some sections mount late. Every style it writes it
 * also clears, and only those: a stage can be the in of one seam and the out
 * of the next.
 */
function seam(out: HTMLElement) {
  let inn: HTMLElement | null = null;
  let iris: HTMLElement | null = null; // the portal opening, under the next stage
  let joined = false;
  // layout changes made while joined, with the inline values they replaced
  const saved: [HTMLElement, "height" | "marginTop" | "zIndex" | "position", string][] = [];
  const set = (el: HTMLElement, prop: "height" | "marginTop" | "zIndex" | "position", v: string) => {
    saved.push([el, prop, el.style[prop]]);
    el.style[prop] = v;
  };
  const restore = () => {
    while (saved.length) {
      const [el, prop, v] = saved.pop()!;
      el.style[prop] = v;
    }
    delete runway(out).dataset.diveTail;
  };

  // dive state, set when a dive starts and dropped when it resets
  let portal: Box | null = null; // the portal, measured once as the dive starts
  let radius = 0; // its corner radius
  let round = false; // a round portal (a moon, a face, an eye) opens as a circle
  let origin = { x: 0, y: 0 }; // the scene being left, its untransformed corner
  let box: Box | null = null; // the next stage, where it pins
  let fades: HTMLElement[] = []; // captions and HUD of the scene being left
  let was: string[] = []; // their own inline opacity, given back after
  let dirty = false;

  const freeInn = () => {
    if (!inn) return;
    const held = inn.hasAttribute("data-dive-held");
    inn.removeAttribute("data-dive-held");
    inn.style.position = "";
    inn.style.top = "";
    inn.style.left = "";
    inn.style.width = "";
    inn.style.height = "";
    inn.style.transform = "";
    inn.style.transformOrigin = "";
    inn.style.clipPath = "";
    inn.style.opacity = "";
    // a section that came back into view while its stage was held put off
    // remeasuring its scenes (smooth-scroll.tsx): do it now
    const sec = inn.closest<HTMLElement>("section[data-refresh-later]");
    if (held && sec) {
      delete sec.dataset.refreshLater;
      ScrollTrigger.getAll()
        .filter((t) => t.trigger instanceof Element && sec.contains(t.trigger) && t.trigger !== runway(out))
        .forEach((t) => t.refresh());
    }
  };

  const reset = () => {
    if (!dirty) return;
    dirty = false;
    fades.forEach((f, i) => (f.style.opacity = was[i] ?? ""));
    fades = [];
    was = [];
    portal = null;
    box = null;
    out.style.transform = "";
    out.style.transformOrigin = "";
    out.style.opacity = "";
    out.style.visibility = "";
    freeInn();
    if (iris) {
      iris.style.opacity = "0";
      iris.style.transform = "";
    }
  };

  // join only where the runways meet: the out stage's runway ends right where
  // the in stage's runway starts. Checked on every refresh, since stages
  // grow once their motion starts.
  // a section culled to save phone memory has no layout to read: open it
  // for the measurement, then lock it again at its new height, so the page
  // is the same length whether a section is culled or not (a page that grew
  // as you scrolled is what made it jump)
  const joint = () => {
    const next = nextIn(out);
    const shut = [out, next]
      .map((e) => e?.closest<HTMLElement>("section[data-cull]"))
      .filter((sec, i, all): sec is HTMLElement => !!sec && all.indexOf(sec) === i);
    shut.forEach((sec) => {
      sec.removeAttribute("data-cull");
      sec.style.height = "";
    });
    try {
      join();
    } finally {
      shut.forEach((sec) => {
        sec.style.height = `${sec.offsetHeight}px`;
        sec.setAttribute("data-cull", "");
      });
    }
  };
  const join = () => {
    reset();
    restore();
    joined = false;
    const next = nextIn(out);
    if (next !== inn) {
      iris?.remove();
      inn = next;
    }
    if (!inn) return;
    // both must be pinned stages here (some pin only on a laptop)
    if (getComputedStyle(out).position !== "sticky" || getComputedStyle(inn).position !== "sticky") return;
    const ro = runway(out);
    const ri = runway(inn);
    const ra = ro.getBoundingClientRect();
    const rb = ri.getBoundingClientRect();
    if (Math.abs(ra.bottom - rb.top) > 8) return;
    joined = true;
    const H = window.innerHeight;
    // the scene being left finishes its own story, then holds still for the
    // dive: its runway gets a tail as long as the dive (see storyEnd)
    set(ro, "height", `${ra.height + H * DIVE}px`);
    ro.dataset.diveTail = String(H * DIVE);
    // the next stage's story starts as it lands; its runway grows by the
    // stretch it spends pinned inside the dive
    set(ri, "height", `${rb.height + H * LEAD}px`);
    // and it comes up under the scene being left, on top of it
    const pull = pullOf(out, ri);
    set(pull, "marginTop", `${-H * (1 + LEAD)}px`);
    if (getComputedStyle(pull).position === "static") set(pull, "position", "relative");
    set(pull, "zIndex", "20");
    if (!iris) {
      iris = document.createElement("div");
      iris.className = "ap-dive-iris";
      iris.setAttribute("aria-hidden", "true");
    }
    ri.prepend(iris);
  };

  const apply = (k: number) => {
    if (!joined || !inn) return;
    dirty = true;
    if (k <= 0) {
      reset();
      // the next stage waits, unseen, as it rises under this one
      dirty = true;
      inn.style.opacity = "0";
      return;
    }
    if (k >= 0.999) {
      // landed: the next stage is back in the page, pinned where it was
      // held, and the scene left behind is hidden with its zoom dropped so
      // no oversized layer lingers (phones count every one of them)
      portal = null;
      box = null;
      freeInn();
      out.style.transform = "";
      out.style.visibility = "hidden";
        if (iris) iris.style.opacity = "0";
      return;
    }
    out.style.visibility = "";
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (!portal) {
      // everything is measured once, when the dive starts: the scene being
      // left has finished its story and holds still, so its portal does not
      // move, and nothing is re-read (re-reading is what made it shake)
      out.style.transform = "";
      freeInn();
      const el = pickPortal(out);
      if (!el) return;
      portal = where(el);
      const o = out.getBoundingClientRect();
      origin = { x: o.left, y: o.top };
      radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      round = el.dataset.portalRound !== undefined || out.dataset.portalRound !== undefined;
      fades = Array.from(out.querySelectorAll<HTMLElement>("[data-dive-fade]"));
      // a busy scene (a grid of cards) keeps only the portal: everything
      // beside it on its way up to the stage fades with the captions
      if (out.dataset.portalSolo !== undefined) {
        // a bare marker (an eye drawn on a photo) keeps what it marks
        const from = el.childElementCount ? el : el.parentElement;
        for (let a: HTMLElement | null = from; a && a !== out; a = a.parentElement) {
          for (const sib of a.parentElement?.children ?? []) {
            if (sib !== a && sib instanceof HTMLElement && !sib.classList.contains("ap-dive-sky")) fades.push(sib);
          }
        }
      }
      // a portal that is a card opens as a bare window: its own words go too
      if (out.dataset.portalEmpty !== undefined) {
        for (const c of el.children) if (c instanceof HTMLElement) fades.push(c);
      }
      // nothing that holds the portal fades with it
      fades = fades.filter((f) => !f.contains(el));
      was = fades.map((f) => f.style.opacity);
      // the next stage is lifted out of the scroll for the dive and held
      // where it will pin, so the page scrolling under it cannot jolt it
      const n = inn.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(inn).top) || 0;
      box = { cx: n.left + n.width / 2, cy: top + n.height / 2, w: n.width, h: n.height };
      inn.setAttribute("data-dive-held", "");
      inn.style.position = "fixed";
      inn.style.top = `${top}px`;
      inn.style.left = `${n.left}px`;
      inn.style.width = `${n.width}px`;
      inn.style.height = `${n.height}px`;
    }
    if (!box || !iris) return;
    const u = portal;
    // a steady exponential fall until the portal covers the screen
    const need = round
      ? Math.hypot(W, H) / Math.min(u.w, u.h)
      : Math.max(W / u.w, H / u.h);
    const end = Math.max(1.01, need * 1.04);
    // f: how far the fall has gone, in zoom (0 at the portal, 1 covering);
    // a fast start so a small portal opens quickly, settling into the landing
    const f = Math.pow(k, 0.75);
    const z = Math.exp(Math.log(end) * f);
    // the portal drifts to the middle of the screen as we fall
    const m = ss(0, 0.8, k);
    const px = u.cx + (W / 2 - u.cx) * m;
    const py = u.cy + (H / 2 - u.cy) * m;
    // the scene being left: the camera falls toward its portal. Only a
    // transform moves, so the GPU does it without repainting anything.
    const tx = px - origin.x - (u.cx - origin.x) * z;
    const ty = py - origin.y - (u.cy - origin.y) * z;
    out.style.transformOrigin = "0 0";
    if (f > 0.93) {
      // covered by the iris: drop the huge layer
      out.style.visibility = "hidden";
      out.style.transform = "";
    } else {
      out.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${z.toFixed(4)})`;
    }
    // words don't survive a fall: the scene's captions go first
    const fo = 1 - ss(0, 0.12, k);
    fades.forEach((el, i) => (el.style.opacity = String(fo * (was[i] === "" ? 1 : Number(was[i]) || 0))));
    // the iris: the portal's own shape, filled with the night, opening with
    // the camera until it is the whole screen (a pupil dilating)
    // once the scene left behind is gone, the night hands over to the sky
    iris.style.opacity = String(ss(0, 0.06, k) * (1 - ss(0.94, 1, f)));
    iris.style.borderRadius = round ? "50%" : `${radius}px`;
    iris.style.width = `${u.w}px`;
    iris.style.height = `${u.h}px`;
    iris.style.transform = `translate3d(${(px - u.w / 2).toFixed(2)}px, ${(py - u.h / 2).toFixed(2)}px, 0) scale(${z.toFixed(4)})`;
    // the next scene comes up out of the dark as the iris fills the screen,
    // settling from slightly close
    const e = ss(0.78, 0.99, f);
    inn.style.opacity = String(e);
    inn.style.transformOrigin = "50% 50%";
    inn.style.transform = `scale(${(1.06 - 0.06 * e).toFixed(4)})`;
  };

  ScrollTrigger.addEventListener("refreshInit", joint);
  joint();
  // the dive runs over the tail of the scene being left: from when its
  // runway's end is one dive below the screen's bottom edge
  const st = ScrollTrigger.create({
    trigger: runway(out),
    start: () => `bottom ${window.innerHeight * (1 + DIVE)}px`,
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
  return () => {
    ScrollTrigger.removeEventListener("refreshInit", joint);
    st.kill();
    dirty = true;
    reset();
    restore();
    iris?.remove();
  };
}

/** The section under the top edge of the screen, and where it sits. Pulled
 * sections overlap the one before, so the last one that has reached the top
 * is the one in view. */
function anchorNow() {
  let el: HTMLElement | null = null;
  let top = 0;
  for (const s of document.querySelectorAll<HTMLElement>("main section[id]")) {
    if (s.parentElement?.closest("section")) continue;
    const t = s.getBoundingClientRect().top;
    if (t > 1) break;
    el = s;
    top = t;
  }
  return el ? { el, top } : null;
}

export function Seams() {
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useMotionGSAP(({ reduced }) => {
    if (reduced) return;
    const html = document.documentElement;
    html.setAttribute("data-seams", "");

    // A remeasure rebuilds every seam, and a seam that joins or lets go
    // moves everything below it by up to a screen. Whatever you were looking
    // at stays where it was: note the section at the top edge before any
    // seam lets go (this listener is added before theirs), and scroll it back
    // under you once the page is measured again.
    let anchor: ReturnType<typeof anchorNow> = null;
    const note = () => {
      anchor = anchorNow();
    };
    const keep = () => {
      const a = anchor;
      anchor = null;
      if (!a || !a.el.isConnected) return;
      const d = a.el.getBoundingClientRect().top - a.top;
      if (Math.abs(d) < 1) return;
      const y = window.scrollY + d;
      const l = lenisRef.current;
      if (l) l.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    };
    ScrollTrigger.addEventListener("refreshInit", note);
    ScrollTrigger.addEventListener("refresh", keep);

    let outs: HTMLElement[] = [];
    let cleanups: (() => void)[] = [];
    const same = () => {
      const now = document.querySelectorAll<HTMLElement>("main [data-dive-out]");
      return now.length === outs.length && outs.every((o, i) => o === now[i]);
    };
    const build = () => {
      cleanups.forEach((c) => c());
      outs = Array.from(document.querySelectorAll<HTMLElement>("main [data-dive-out]"));
      cleanups = outs.map(seam);
    };
    build();
    // Sections that mount late (Signals, Contact) bring stages of their own.
    // Join them as soon as they appear, not on whatever remeasure comes next:
    // left for later, that join happened as you scrolled into them, and the
    // page lurched by a screen. Never mid-fling, though (see smooth-scroll).
    let scrolledAt = 0;
    const onScroll = () => {
      scrolledAt = performance.now();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    let timer = 0;
    const rejoin = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (same()) return;
        if (performance.now() - scrolledAt < 400) return rejoin();
        build();
        ScrollTrigger.refresh();
      }, 120);
    };
    const mo = new MutationObserver(rejoin);
    const main = document.querySelector("main");
    if (main) mo.observe(main, { childList: true, subtree: true });
    ScrollTrigger.addEventListener("refresh", rejoin);

    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      mo.disconnect();
      window.removeEventListener("scroll", onScroll);
      ScrollTrigger.removeEventListener("refresh", rejoin);
      ScrollTrigger.removeEventListener("refreshInit", note);
      ScrollTrigger.removeEventListener("refresh", keep);
      cleanups.forEach((c) => c());
      html.removeAttribute("data-seams");
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  });

  return null;
}

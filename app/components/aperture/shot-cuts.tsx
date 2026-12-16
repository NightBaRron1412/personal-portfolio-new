"use client";

import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";
import { BloodMoon } from "./blood-moon";

/**
 * Cuts between sections. Instead of scrolling a heading, a lead line and
 * empty space up the screen, a curtain of the genjutsu sky closes over the
 * scene you are leaving, the next chapter's title prints over the moon, and
 * the curtain opens on the next scene, already pinned in place. Everything is
 * scrubbed by scroll. The real headings stay in the page for screen readers
 * and anchor jumps; only their look moves into the curtain.
 *
 * ?tx=bars or ?tx=iris swaps how the curtain closes (for comparing styles).
 */
type Style = "sky" | "bars" | "iris";

type Shot = { index: string; title: string; lead: string };

/** Sections without a lead under their heading get a short one here. */
const LEADS: Record<string, string> = {
  about: "Linux GPU drivers for ROCm, at AMD.",
  skills: "Silicon to model, seven layers deep.",
  work: "Case studies you can watch run.",
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const BLADES = 8;

export function ShotCuts() {
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const lines = useRef<SVGGElement>(null);
  const [style, setStyle] = useState<Style>("sky");
  const [shot, setShot] = useState<Shot | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tx");
    if (q === "bars" || q === "iris" || q === "sky") setStyle(q);
  }, []);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const cardEl = card.current;
      if (reduced || !el || !cardEl) return;
      const html = document.documentElement;
      html.setAttribute("data-shots", style);

      let current: HTMLElement | null = null;
      const hide = () => {
        el.style.visibility = "hidden";
        current = null;
      };

      const render = (section: HTMLElement, p: number) => {
        // close, hold while the boundary passes under the curtain, open
        const k = ss(0, 0.16, p) * (1 - ss(0.8, 1, p));
        if (k <= 0.001) {
          if (current === section) hide();
          return;
        }
        if (current !== section) {
          current = section;
          setShot({
            index: section.dataset.shot ?? "",
            title: section.dataset.shotTitle ?? "",
            lead: section.dataset.shotLead || LEADS[section.id] || "",
          });
        }
        el.style.visibility = "visible";
        const W = window.innerWidth;
        const H = window.innerHeight;
        if (style === "sky") {
          el.style.opacity = String(k);
        } else if (style === "bars") {
          const e = (1 - k) * 50;
          el.style.clipPath = `inset(${e}% 0 ${e}% 0)`;
        } else {
          const R = Math.hypot(W, H) / 2 + 4;
          const r = R * (1 - k);
          const rot = (p < 0.5 ? k : 2 - k) * 1.2;
          const v: [number, number][] = [];
          for (let i = 0; i < BLADES; i++) {
            const a = rot + (i * Math.PI * 2) / BLADES;
            v.push([W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r]);
          }
          const hole = v.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
          el.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z${hole}Z")`;
          // each blade's edge runs on from its corner of the opening
          const g = lines.current;
          if (g) {
            const L = Math.hypot(W, H);
            Array.from(g.children).forEach((ln, i) => {
              const [px, py] = v[i];
              const [qx, qy] = v[(i + BLADES - 1) % BLADES];
              const m = Math.hypot(px - qx, py - qy) || 1;
              ln.setAttribute("x1", px.toFixed(1));
              ln.setAttribute("y1", py.toFixed(1));
              ln.setAttribute("x2", (px + ((px - qx) / m) * L).toFixed(1));
              ln.setAttribute("y2", (py + ((py - qy) / m) * L).toFixed(1));
            });
          }
        }
        el.style.setProperty("--k", k.toFixed(3));
        el.style.setProperty("--p", p.toFixed(3));
        cardEl.style.setProperty("--t", ss(0.12, 0.45, p).toFixed(3));
        cardEl.style.setProperty("--l", ss(0.34, 0.5, p).toFixed(3));
        el.style.setProperty("--x", ss(0.62, 0.8, p).toFixed(3));
      };

      const sections = Array.from(
        document.querySelectorAll<HTMLElement>("main section[data-shot]")
      );
      sections.forEach((s) => {
        ScrollTrigger.create({
          trigger: s,
          // shut from a screen before this section's top reaches the viewport
          // (while the last scene is still pinned) until its first stage pins
          start: "top 125%",
          end: "top -30%",
          onUpdate: (self) => render(s, self.progress),
          onLeave: () => current === s && hide(),
          onLeaveBack: () => current === s && hide(),
        });
      });
      hide();
      // the headings just left the flow: remeasure every trigger on the page
      const raf = requestAnimationFrame(() => ScrollTrigger.refresh());

      return () => {
        cancelAnimationFrame(raf);
        html.removeAttribute("data-shots");
        el.style.cssText = "";
        requestAnimationFrame(() => ScrollTrigger.refresh());
      };
    },
    { dependencies: [style] }
  );

  const chars = shot ? Array.from(shot.title) : [];
  // letters are numbered across the whole title, but a word never breaks
  const words: { word: string; at: number }[] = [];
  if (shot) {
    let at = 0;
    for (const word of shot.title.split(" ")) {
      words.push({ word, at });
      at += Array.from(word).length + 1;
    }
  }

  return (
    <div
      ref={root}
      aria-hidden
      data-style={style}
      className="ap-shot pointer-events-none fixed inset-0 z-40"
      style={{ visibility: "hidden" }}
    >
      <div className="ap-world-sky" />
      <BloodMoon className="ap-shot-moon" />
      <div className="ap-world-vignette" />
      <div className="ap-shot-bar ap-shot-bar-t" />
      <div className="ap-shot-bar ap-shot-bar-b" />
      {style === "iris" && (
        <svg className="absolute inset-0 h-full w-full">
          <g ref={lines} stroke="rgba(255,74,53,.55)" strokeWidth="1.2">
            {Array.from({ length: BLADES }, (_, i) => (
              <line key={i} />
            ))}
          </g>
        </svg>
      )}
      <div ref={card} className="ap-shot-card">
        {shot && (
          <>
            <span className="ap-shot-index mono">{shot.index}</span>
            <span className="ap-shot-title" style={{ ["--n" as string]: chars.length }}>
              {words.map(({ word, at }, w) => (
                <span key={w} className="ap-shot-word">
                  {Array.from(word).map((c, i) => (
                    <span key={i} style={{ ["--i" as string]: at + i }}>
                      {c}
                    </span>
                  ))}
                </span>
              ))}
            </span>
            <span className="ap-shot-rule" />
            {shot.lead && <span className="ap-shot-lead">{shot.lead}</span>}
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useRef } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { profile } from "@/data/profile";
import { useMotionGSAP } from "../ds/use-motion";
import { storyEnd } from "./seams";

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const { degrees, awards } = profile.education;

type Sheet = {
  id: string;
  school: string;
  degree: string;
  year: string;
  value: number;
  max: number;
  rows: [string, string][];
};

const LABELS = ["Standing", "Rank", "Funding"];

/** Degrees oldest first, as spec rows: details split into labeled lines, plus any award the school gave. */
const SHEETS: Sheet[] = degrees
  .slice()
  .reverse()
  .map((d, i) => {
    const [v, m] = d.gpa.split("/").map((s) => Number.parseFloat(s));
    const rows: [string, string][] = d.details.startsWith("Research focus:")
      ? d.details
          .replace("Research focus:", "")
          .split(",")
          .map((t, j) => [j ? "" : "Focus", t.trim()] as [string, string])
      : d.details.split(/,\s*/).map((t, j) => [LABELS[j] ?? "Note", t] as [string, string]);
    awards
      .filter((a) => a.issuer === d.school)
      .forEach((a) => rows.push(["Award", `${a.title}, ${a.year}`]));
    return {
      id: `DS-0${i + 1}`,
      school: d.school,
      degree: d.degree,
      year: d.year,
      value: Number.isFinite(v) ? v : 0,
      max: Number.isFinite(m) && m > 0 ? m : 4,
      rows,
    };
  });

const PRIZE = awards.find((a) => a.issuer === "HUAWEI");

/**
 * Education as two datasheets. The section pins; the first sheet slides
 * in and its final GPA prints, then the second sheet replaces it, then the
 * HUAWEI global first prize is stamped onto the page as a hanko seal and its
 * title wipes in below. Everything is scrubbed by the scroll.
 */
export function Datasheet() {
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const sheets = [...el.querySelectorAll<HTMLElement>("[data-sheet]")].map((s) => ({
        el: s,
        window: s.parentElement!,
        body: s.querySelector<HTMLElement>("[data-print]")!,
        scan: s.querySelector<HTMLElement>("[data-scan]")!,
      }));
      const reader = el.querySelector<HTMLElement>("[data-reader]")!;
      const seal = el.querySelector<HTMLElement>("[data-seal]");
      const splash = el.querySelector<HTMLElement>("[data-splash]");
      const scrim = el.querySelector<HTMLElement>("[data-scrim]");
      const cap = el.querySelector<HTMLElement>("[data-cap]");
      const hud = el.querySelector<HTMLElement>("[data-hud]")!;
      const [a, b] = sheets;
      // the first sheet rises while the section scrolls into view, so the
      // stage is never empty when it pins
      let pre = 0;
      let lastP = 0;

      // a sheet rises out of the desk in 3D, then prints top to bottom under a scan line
      const pose = (el: HTMLElement, rise: number) => {
        el.style.transform = `perspective(1400px) translate3d(0,${(1 - rise) * 90}px,${-(1 - rise) * 260}px) rotateX(${(1 - rise) * 34}deg)`;
        el.style.opacity = String(rise);
      };
      const print = (s: (typeof sheets)[number], f: number) => {
        s.body.style.clipPath = f >= 1 ? "" : `inset(0 0 ${((1 - f) * 100).toFixed(2)}% 0)`;
        s.scan.style.top = `${(f * 100).toFixed(2)}%`;
        s.scan.style.opacity = f > 0 && f < 1 ? "1" : "0";
      };

      const run = (p: number) => {
        lastP = p;
        const in1 = Math.max(ss(0, 0.42, pre), ss(0, 0.08, p));
        // A single scan across both viewport-sized windows. Neither
        // degree can bleed through the other, even when their heights differ.
        const scan = ss(0.35, 0.54, p);
        const edge = (scan * 100).toFixed(3) + "%";
        reader.style.top = edge;
        reader.style.opacity = String(ss(0.06, 0.19, scan) * (1 - ss(0.76, 0.9, scan)));
        const lift = ss(0.68, 0.74, p);
        const stamp = ss(0.72, 0.78, p);
        const hit = ss(0.78, 0.83, p) * (1 - ss(0.83, 0.88, p));
        if (a) {
          pose(a.el, in1);
          // Retire all old credentials together before the reader prints
          // a new school. A stopped scan must never pair it with the old GPA.
          a.body.style.opacity = String(1 - ss(0.07, 0.21, scan));
          a.window.style.clipPath = scan ? `inset(${edge} 0 0)` : "";
          // slow camera push while it holds the screen
          const d1 = ss(0.04, 0.42, p);
          a.el.style.transform += ` rotateY(${lerp(-6, 5, d1)}deg) scale(${1 + d1 * 0.05})`;
          print(a, Math.max(ss(0, 0.49, pre), ss(0, 0.12, p)));
        }
        if (b) {
          b.body.style.opacity = String(ss(0.21, 0.3, scan));
          b.window.style.clipPath = scan < 1 ? `inset(0 0 calc(100% - ${edge}))` : "";
          pose(b.el, 1);
          const d2 = ss(0.46, 0.7, p);
          b.el.style.transform += ` rotateY(${lerp(-6, 4, d2) * (1 - lift)}deg) translateY(${-lift * 40}px) scale(${(1 + d2 * 0.04 - lift * 0.14) * (1 - hit * 0.025)})`;
          b.el.style.opacity = String(1 - lift * 0.88);
        }
        if (seal) {
          seal.style.opacity = String(stamp);
          seal.style.transform = `scale(${lerp(1.65, 1, stamp)}) rotate(${lerp(-26, -8, stamp)}deg)`;
        }
        if (splash) {
          const sp = ss(0.78, 0.9, p);
          splash.style.opacity = String((stamp > 0.99 ? 1 : 0) * (1 - sp) * 0.9);
          splash.style.transform = `rotate(-8deg) scale(${1 + sp * 1.1})`;
        }
        if (scrim) scrim.style.opacity = String(ss(0.74, 0.8, p));
        // The seal and its caption stay together through the handoff.
        if (cap) {
          const cp = ss(0.76, 0.93, p);
          cap.style.opacity = String(ss(0, 0.26, cp));
          cap.style.clipPath = `inset(0 ${(1 - cp) * 100}% 0 0)`;
        }
        hud.textContent =
          scan <= 0.21 ? (SHEETS[0]?.id ?? "") : p < 0.74 ? (SHEETS[1]?.id ?? "") : "stamped";
      };

      run(0);
      const enter = ScrollTrigger.create({
        trigger: el,
        // begun before the dive into it starts, so the portal is never an empty box
        start: "top 110%",
        end: "top top",
        onUpdate: (self) => {
          pre = self.progress;
          run(lastP);
        },
        onRefresh: (self) => {
          pre = self.progress;
          run(lastP);
        },
      });
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: storyEnd(el),
        onUpdate: (self) => run(self.progress),
        onRefresh: (self) => run(self.progress),
      });
      return () => {
        enter.kill();
        st.kill();
      };
    },
    { scope: root }
  );

  return (
    <div
      ref={root}
      className="relative -mx-4 sm:-mx-6 lg:mx-[calc(50%-50vw)]"
      style={{ height: "335svh" }}
    >
      <div className="ap-track">
      <div data-stage data-dive-in data-dive-out data-portal-sel="[data-seal]" className="sticky top-0 h-lvh overflow-hidden ap-stage-fade">
        <div aria-hidden className="ap-cr-sky" />
        <div className="ap-ds-hud absolute inset-x-4 top-[92px] z-10 flex justify-between font-mono text-[12px] text-ink-faint sm:inset-x-6 lg:inset-x-(--ap-gutter) lg:top-[104px] lg:text-[13px]">
          <span>education</span>
          <span data-hud aria-hidden className="text-ember-text">
            {SHEETS[0]?.id}
          </span>
        </div>
        {SHEETS.map((s) => (
          <div key={s.id} className="absolute inset-0 pointer-events-none">
            <article data-sheet className="ap-ds" style={{ opacity: 0 }}>
              <i data-scan aria-hidden className="ap-ds-scan" />
              <div data-print className="ap-ds-body">
                <div className="ap-ds-pn flex justify-between font-mono text-[12px] text-ink-faint">
                  <span>
                    {s.id} · {s.school}
                  </span>
                  <span>{s.year}</span>
                </div>
                <h3 className="ap-ds-h">{s.degree}</h3>
                <div className="ap-ds-gg">
                  <svg viewBox="0 0 112 112" aria-hidden>
                    <circle cx="56" cy="56" r="46" fill="none" stroke="#2a1d20" strokeWidth="8" />
                    <circle
                      data-arc
                      cx="56"
                      cy="56"
                      r="46"
                      fill="none"
                      stroke="#f0283c"
                      strokeWidth="8"
                      pathLength="100"
                      strokeDasharray={`${(s.value / s.max) * 100} 100`}
                      transform="rotate(-90 56 56)"
                    />
                    {Array.from({ length: 20 }, (_, i) => (
                      <path
                        key={i}
                        d="M56 4v6"
                        stroke="#0c0809"
                        strokeWidth="1.5"
                        transform={`rotate(${i * 18} 56 56)`}
                      />
                    ))}
                  </svg>
                  <div className="ap-ds-read">
                    <span className="font-mono text-[12px] text-ink-faint lg:text-[14px]">GPA</span>
                    <div className="ap-ds-v">
                      <span data-val data-lit aria-hidden>
                        {s.value.toFixed(2)}
                      </span>
                      <span className="sr-only">{s.value.toFixed(2)}</span>
                      </div>
                    <small className="font-mono text-[12px] text-ink-faint lg:text-[14px]">
                      of {s.max.toFixed(1)}
                    </small>
                  </div>
                </div>
                <table className="ap-ds-t">
                  <tbody>
                    {s.rows.map(([k, v]) => (
                      <tr key={k + v}>
                        <td>{k}</td>
                        <td>{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        ))}
        <i data-reader aria-hidden className="ap-ds-scan mx-auto max-w-[min(560px,94vw)] lg:max-w-[min(1240px,var(--ap-in))]" />
        {PRIZE ? (
          <>
            <div data-scrim aria-hidden className="ap-ds-scrim" />
            <div data-splash aria-hidden className="ap-ds-splash" />
            <div data-seal className="ap-ds-seal" style={{ opacity: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/seal-first-prize.webp" alt="" width={400} height={400} />
            </div>
            <div className="pointer-events-none absolute inset-0">
              <div data-cap className="ap-ds-cap" style={{ opacity: 0 }}>
                <b>Global First Prize</b>
                <span>Huawei ICT Competition · Cloud Track<br />Shenzhen, {PRIZE.year}</span>
              </div>
            </div>
          </>
        ) : null}

      </div>
      </div>
    </div>
  );
}

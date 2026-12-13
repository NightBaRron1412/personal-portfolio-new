"use client";

import { useRef } from "react";
import { profile } from "@/data/profile";
import { gsap } from "@/lib/gsap";
import { MARKS } from "./aperture/marks";
import { useMotionGSAP } from "./ds/use-motion";
import { Reveal } from "./reveal";

type Org = { name: string; logo?: string; kind: "worked" | "studied" };

// unique orgs (experience + schools), preserving order
const ORGS: Org[] = (() => {
  const seen = new Set<string>();
  const list: Org[] = [];
  for (const job of profile.experience) {
    if (!seen.has(job.company)) {
      seen.add(job.company);
      list.push({ name: job.company, logo: job.logo, kind: "worked" });
    }
  }
  for (const d of profile.education.degrees) {
    if (!seen.has(d.school)) {
      seen.add(d.school);
      list.push({ name: d.school, logo: d.logo, kind: "studied" });
    }
  }
  return list;
})();

const pad = (n: number) => String(n).padStart(2, "0");

function Credit({ o, i }: { o: Org; i: number }) {
  const m = o.logo ? MARKS[o.logo] : undefined;
  if (!m)
    return (
      <span data-credit={i} className="ap-credit-txt">
        {o.name}
      </span>
    );
  // wordmarks sit lower so their optical weight matches the crests
  const h = m.ar > 2.2 ? 26 : 42;
  return (
    <span
      data-credit={i}
      className="ap-credit"
      style={{
        width: `${Math.min(m.ar * h, 150)}px`,
        height: `${h}px`,
        WebkitMaskImage: `url(${m.src})`,
        maskImage: `url(${m.src})`,
      }}
    />
  );
}

/**
 * Worked at · studied at, read by a scan beam: etched marks roll along a rail and
 * light up as they pass a crimson read head, which prints who it is reading.
 * Scrolling feeds the belt; hovering stops it. Reduced motion gets a still, lit row.
 */
export function WorkedAt() {
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;
      const lane = el.querySelector<HTMLElement>("[data-lane]");
      const track = el.querySelector<HTMLElement>("[data-track]");
      const set = el.querySelector<HTMLElement>("[data-set]");
      const ro = el.querySelector<HTMLElement>("[data-ro]");
      const roI = el.querySelector<HTMLElement>("[data-ro-i]");
      const roK = el.querySelector<HTMLElement>("[data-ro-k]");
      if (!lane || !track || !set || !ro || !roI || !roK) return;
      el.dataset.live = "";
      const items = [...track.querySelectorAll<HTMLElement>("[data-credit]")];
      let centers: number[] = [];
      let setW = 1;
      const measure = () => {
        centers = items.map((it) => it.offsetLeft + it.offsetWidth / 2);
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        setW = set.offsetWidth + gap;
      };
      measure();
      const ro2 = new ResizeObserver(measure);
      ro2.observe(lane);

      let x = 0;
      let speed = 0; // px/s, eased toward target
      let hover = false;
      let boost = 0;
      let lastY = window.scrollY;
      let cur = -1;
      let visible = false;

      const tick = (_t: number, dtMs: number) => {
        const dt = Math.min(dtMs, 50) / 1000;
        const y = window.scrollY;
        boost = Math.min(boost * Math.exp(-dt * 3) + Math.abs(y - lastY) * 2.2, 900);
        lastY = y;
        const target = hover ? 0 : 46 + boost;
        speed += (target - speed) * (1 - Math.exp(-dt * 5));
        x -= speed * dt;
        if (x <= -setW) x += setW;
        track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
        const beam = lane.clientWidth / 2;
        let best = -1;
        let bestD = 1e9;
        items.forEach((it, k) => {
          const d = Math.abs(x + centers[k] - beam);
          const lit = Math.max(0, 1 - d / 110);
          it.style.setProperty("--lit", (lit * lit).toFixed(3));
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        });
        const idx = best % ORGS.length;
        if (bestD < 70 && idx !== cur) {
          cur = idx;
          const o = ORGS[idx];
          ro.textContent = o.name;
          roI.textContent = `${pad(idx + 1)}/${pad(ORGS.length)}`;
          roK.textContent = o.kind === "worked" ? "worked" : "studied";
          gsap.fromTo(
            ro,
            { autoAlpha: 0.2, x: -6 },
            { autoAlpha: 1, x: 0, duration: 0.35, ease: "power2.out" }
          );
        }
      };
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting === visible) return;
        visible = e.isIntersecting;
        if (visible) {
          lastY = window.scrollY;
          gsap.ticker.add(tick);
        } else gsap.ticker.remove(tick);
      });
      io.observe(lane);
      const on = () => (hover = true);
      const off = () => (hover = false);
      lane.addEventListener("pointerenter", on);
      lane.addEventListener("pointerleave", off);
      return () => {
        gsap.ticker.remove(tick);
        io.disconnect();
        ro2.disconnect();
        lane.removeEventListener("pointerenter", on);
        lane.removeEventListener("pointerleave", off);
        delete el.dataset.live;
      };
    },
    { scope: root }
  );

  return (
    <Reveal>
      <div ref={root} className="ap-scan py-8">
        <p className="eyebrow mb-6 text-center">worked at · studied at</p>
        <ul className="sr-only">
          {ORGS.map((o) => (
            <li key={o.name}>{o.name}</li>
          ))}
        </ul>
        <div data-lane aria-hidden className="ap-scan-lane">
          <div data-track className="ap-scan-track">
            <div data-set className="ap-scan-set">
              {ORGS.map((o, i) => (
                <Credit key={o.name} o={o} i={i} />
              ))}
            </div>
            <div className="ap-scan-set ap-scan-dup">
              {ORGS.map((o, i) => (
                <Credit key={o.name} o={o} i={i + ORGS.length} />
              ))}
            </div>
          </div>
          <i className="ap-scan-beam" />
        </div>
        <p aria-hidden className="ap-scan-ro">
          <span data-ro-i>01/{pad(ORGS.length)}</span>
          <b data-ro>{ORGS[0]?.name}</b>
          <span data-ro-k>worked</span>
        </p>
      </div>
    </Reveal>
  );
}

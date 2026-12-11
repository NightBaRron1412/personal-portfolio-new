"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";
import { cn } from "@/lib/utils";

const RAMP = " .,:;-=+*cxoX0%#@";
const COLS = 46;

type Cell = { lum: number; r: number };

/**
 * A photo that first appears as crimson ASCII, then burns through to the
 * picture cell by cell as it scrolls into view. Hovering replays a short
 * flicker. The photo underneath is a real <img>, so it is what screen readers,
 * reduced motion and no-JS visitors get.
 */
export function AsciiPortrait({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!hydrated || !el || !cv) return;
    if (!motionEnabled) {
      cv.style.visibility = "hidden";
      return;
    }
    cv.style.visibility = "visible";
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    let cells: Cell[] = [];
    let cols = COLS;
    let rows = 0;
    const state = { p: 0 };
    let alive = true;

    const draw = () => {
      const w = cv.width;
      const h = cv.height;
      ctx.clearRect(0, 0, w, h);
      if (!rows) {
        ctx.fillStyle = "#050304";
        ctx.fillRect(0, 0, w, h);
        return;
      }
      const cw = w / cols;
      const ch = h / rows;
      ctx.font = `600 ${Math.round(ch * 0.92)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const p = state.p;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const c = cells[y * cols + x];
          if (c.r < p) continue; // burned through: the photo shows
          const x0 = Math.floor(x * cw);
          const y0 = Math.floor(y * ch);
          const x1 = Math.ceil((x + 1) * cw);
          const y1 = Math.ceil((y + 1) * ch);
          const front = c.r - p < 0.03 && p > 0;
          ctx.fillStyle = front ? "rgba(240,40,60,0.6)" : "#050304";
          ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          if (front) continue;
          const g = RAMP[Math.min(RAMP.length - 1, Math.floor(c.lum * RAMP.length))];
          if (g === " ") continue;
          const a = 0.25 + c.lum * 0.75;
          ctx.fillStyle = `rgba(${Math.round(150 + 105 * c.lum)},${Math.round(20 + 60 * c.lum * c.lum)},${Math.round(36 + 50 * c.lum * c.lum)},${a})`;
          ctx.fillText(g, x0 + cw / 2, y0 + ch / 2 + 0.5);
        }
      }
    };

    const size = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      draw();
    };

    const img = new Image();
    img.src = src;
    img
      .decode()
      .then(() => {
        if (!alive) return;
        const r = el.getBoundingClientRect();
        cols = r.width < 300 ? 34 : COLS;
        // glyph cells are about 1.5 times taller than wide
        rows = Math.max(1, Math.round((cols * (r.height / r.width)) / 1.5));
        const off = document.createElement("canvas");
        off.width = cols;
        off.height = rows;
        const o = off.getContext("2d", { willReadFrequently: true });
        if (!o) return;
        // cover-fit the photo into the grid, like object-cover does
        const s = Math.max(cols / img.width, rows / img.height);
        const dw = img.width * s;
        const dh = img.height * s;
        o.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
        const px = o.getImageData(0, 0, cols, rows).data;
        cells = [];
        for (let i = 0; i < cols * rows; i++) {
          const l = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
          // burn from the bottom up, with noise so the front is ragged
          const y = Math.floor(i / cols) / rows;
          cells.push({ lum: Math.pow(l, 1.25), r: Math.min(0.999, (1 - y) * 0.55 + Math.random() * 0.45) });
        }
        size();
      })
      .catch(() => {
        cv.style.visibility = "hidden";
      });

    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 45%",
      once: true,
      onEnter: () => {
        gsap.to(state, { p: 1, duration: 2.6, delay: 0.15, ease: "power2.inOut", onUpdate: draw });
      },
    });

    const flicker = () => {
      if (state.p < 1) return;
      gsap.fromTo(state, { p: 0.62 }, { p: 1, duration: 0.9, ease: "power3.out", onUpdate: draw });
    };
    el.addEventListener("pointerenter", flicker);

    return () => {
      alive = false;
      ro.disconnect();
      st.kill();
      gsap.killTweensOf(state);
      el.removeEventListener("pointerenter", flicker);
    };
  }, [hydrated, motionEnabled, src]);

  return (
    <div ref={wrap} className={cn("group/portrait relative overflow-hidden bg-obsidian", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover grayscale-[0.9] contrast-[1.08] brightness-[0.85] transition-[filter] duration-700 ease-spring group-hover/portrait:grayscale-0 group-hover/portrait:brightness-100"
      />
      {/* crimson grade, lifted on hover */}
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-t from-[#5c0410]/70 via-[#2a0208]/25 to-transparent mix-blend-multiply transition-opacity duration-700 group-hover/portrait:opacity-0"
      />
      <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
    </div>
  );
}

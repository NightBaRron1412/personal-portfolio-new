"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { GLYPHS } from "./renderer";

/**
 * Static ASCII eye drawn once with Canvas 2D, for browsers without WebGL2 or
 * after a lost GPU context. Same layout as the WebGL scene, simplified.
 */
export function EyeFallback({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = c.clientWidth, H = c.clientHeight;
      c.width = W * dpr;
      c.height = H * dpr;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#06070a";
      ctx.fillRect(0, 0, W, H);
      const cw = Math.max(7, Math.round(W / 96)), ch = Math.round(cw * 1.62);
      ctx.font = `700 ${Math.round(cw * 1.3)}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const scale = Math.min(W, H) * (W >= H ? Math.min(0.62, 0.42 * (W / H)) : 0.46);
      for (let j = 0; j * ch < H; j++) {
        for (let i = 0; i * cw < W; i++) {
          const x = ((i + 0.5) * cw - W / 2) / scale;
          const y = -((j + 0.5) * ch - H / 2) / scale;
          const ax = Math.abs(x);
          const shape = Math.pow(Math.max(0, 1 - ax * ax), 0.85);
          const inEye = ax <= 1 && y <= 0.5 * shape && y >= -0.4 * shape;
          let l = 0, ember = false;
          if (inEye) {
            const r = Math.hypot(x, y) / 0.41;
            l = 0.18 + 0.12 * (1 - ax);
            if (r < 1) {
              ember = true;
              l = r < 0.34 ? 0 : 0.45 + 0.35 * Math.max(0, Math.sin(r * 44));
            }
          } else {
            const rr = Math.hypot(x, y);
            if (Math.abs(rr - 1.16) < 0.014) l = 0.3;
          }
          const k = Math.floor(Math.min(0.999, l * 1.3) * 15);
          if (k <= 0) continue;
          ctx.fillStyle = ember ? "#ff4a35" : "#8a909a";
          ctx.globalAlpha = 0.45 + l;
          ctx.fillText(GLYPHS[k], (i + 0.5) * cw, (j + 0.5) * ch);
        }
      }
      ctx.globalAlpha = 1;
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  return <canvas ref={ref} className={cn("block size-full", className)} />;
}

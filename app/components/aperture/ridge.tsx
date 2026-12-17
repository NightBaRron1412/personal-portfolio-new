"use client";

import { useEffect, useRef } from "react";
import { useMotionPreference } from "../../motion-provider";

// Same dark-to-light ramp as the Framekind eye. Only the character and
// intensity change. Moving the grid itself makes small strokes shimmer.
const glyphs = " .:;i+=cxoX08%@";
const photo = "/images/moon-ridge.webp";

function field(canvas: HTMLCanvasElement, image: HTMLImageElement, width: number, height: number) {
  const ctx = canvas.getContext("2d");
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d");
  if (!ctx || !ink) return;

  // Match the cover crop of the photograph. Sample one pixel per cell
  // once, then reuse the tiny sampling surface as a glyph atlas.
  const scale = Math.max(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  const mobile = matchMedia("(max-width: 1023px)").matches;
  const left = (width - w) * (mobile ? 0.12 : 0.28);
  const top = mobile ? 0 : (height - h) / 2;
  canvas.style.setProperty("--disc-x", `${left + 0.248 * w}px`);
  canvas.style.setProperty("--disc-y", `${top + 0.31 * h}px`);
  const cols = Math.min(176, Math.ceil(width / 6));
  const rows = Math.min(100, Math.ceil(height / 10));
  atlas.width = cols;
  atlas.height = rows;
  ink.drawImage(image, left * cols / width, top * rows / height, w * cols / width, h * rows / height);
  const pixels = ink.getImageData(0, 0, cols, rows).data;
  const cells: { i: number; j: number; tone: number; phase: number }[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const red = pixels[4 * (j * cols + i)];
      if (red < 13) continue;
      // The lunar center is at (0.248, 0.31) in the uncropped photo.
      const x = ((i + 0.5) * width / cols - left - 0.248 * w) / h;
      const y = ((j + 0.5) * height / rows - top - 0.31 * h) / h;
      const radius = Math.hypot(x, y);
      const swirl = Math.atan2(y, x) * 2 + radius * 17;
      const mist = x * 9 + y * 16 + Math.sin(x * 12 - y * 8);
      cells.push({
        i, j,
        tone: Math.min(1, red / 175) * Math.min(1, (1 - j / rows) * 1.9),
        phase: radius < 0.214 ? swirl : mist,
      });
    }
  }

  // Integral pixel boundaries keep the atlas sharp. Bound the entire
  // backing store, even on high-DPR displays and landscape phones.
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(560000 / (width * height)));
  const cw = Math.max(1, Math.floor(width * ratio / cols));
  const ch = Math.max(1, Math.floor(height * ratio / rows));
  canvas.width = cols * cw;
  canvas.height = rows * ch;
  atlas.width = glyphs.length * cw;
  atlas.height = ch;
  ink.font = `bold ${Math.min(ch, cw * 1.6)}px monospace`;
  ink.textBaseline = "middle";
  ink.textAlign = "center";

  for (let k = 1; k < glyphs.length; k++) {
    ink.fillText(glyphs[k], (k + 0.5) * cw, ch * 0.51, cw);
  }

  // Submit one bitmap per frame. Thousands of individual sprite draws
  // can back up WebKit's render queue on a software renderer.
  const stride = canvas.width;
  const atlasStride = atlas.width;
  const masks = ink.getImageData(0, 0, atlasStride, ch).data;
  const bitmap = ctx.createImageData(stride, canvas.height);
  const rgba = bitmap.data;
  for (let p = 0; p < rgba.length; p += 4) {
    rgba[p] = 255;
    rgba[p + 1] = 86;
    rgba[p + 2] = 99;
  }
  return (time: number) => {
    for (const { i, j, tone, phase } of cells) {
      const wave = (0.5 + 0.5 * Math.cos(phase - time * 1.3)) ** 3;
      const density = tone * (6 + 8 * wave) + wave * 2;
      const k = Math.min(glyphs.length - 1, Math.round(density));
      const alpha = (0.22 + 0.65 * wave) * Math.min(1, tone * 3);
      for (let y = 0; y < ch; y++) {
        const src = (y * atlasStride + k * cw) * 4 + 3;
        const dest = ((j * ch + y) * stride + i * cw) * 4 + 3;
        for (let x = 0; x < cw * 4; x += 4) {
          rgba[dest + x] = masks[src + x] * alpha;
        }
      }
    }
    ctx.putImageData(bitmap, 0, 0);
  };
}

export function Ridge() {
  const ref = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const { hydrated, motionEnabled } = useMotionPreference();
  // Ask for the photograph only when Contact is about a screen away.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.near = "";
        near.disconnect();
      },
      { rootMargin: "100% 0px" }
    );
    near.observe(el);
    return () => near.disconnect();
  }, []);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !hydrated || !motionEnabled) return;
    let frame = 0;
    let visible = false;
    let width = 0;
    let height = 0;
    let last = 0;
    let draw: ReturnType<typeof field>;
    const image = new Image();
    const tick = (now: number) => {
      if (!draw) return;
      if (now - last >= 1000 / 20 - 1) {
        draw(now / 1000);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden || !width || !height) {
        delete canvas.dataset.live;
        canvas.width = canvas.height = 0;
        draw = undefined;
        return;
      }
      if (!image.src) image.src = photo;
      if (!image.naturalWidth || !image.complete) return;
      draw = field(canvas, image, width, height);
      if (draw) {
        last = 0;
        tick(performance.now());
        canvas.dataset.live = "";
      }
    };
    image.onload = sync;
    const size = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      sync();
    });
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    size.observe(canvas);
    view.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    return () => {
      image.onload = null;
      view.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", sync);
      visible = false;
      sync();
    };
  }, [hydrated, motionEnabled]);

  return (
    <div ref={root} aria-hidden className="ap-ridge">
      <div><canvas ref={ref} data-free width={0} height={0} /></div>
    </div>
  );
}

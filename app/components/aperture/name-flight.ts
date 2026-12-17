// An ink sample becomes a glyph, then joins one of three curling streams.
// No particle simulation: reversing the playhead retraces the exact same path.
type Sample = { x: number; y: number; at: number; seed: number; white: boolean };
const glyphs = "01#*+/:=.";
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function nameFlight(title: HTMLElement, canvas: HTMLCanvasElement) {
  const words = Array.from(title.querySelectorAll<HTMLElement>("[data-word]"));
  const ctx = canvas.getContext("2d");
  const atlas = document.createElement("canvas");
  atlas.width = glyphs.length * 20;
  atlas.height = 60;
  const ink = atlas.getContext("2d")!;
  ink.font = "bold 18px monospace";
  ink.textAlign = "center";
  ["#fff1e9", "#ff3649", "#af071d"].forEach((color, i) => {
    ink.fillStyle = color;
    [...glyphs].forEach((char, j) => ink.fillText(char, j * 20 + 10, i * 20 + 16));
  });
  const points: Sample[] = [];
  let width = 0,
    height = 0,
    step = 0,
    pixelScale = 1;
  let eyeStart = 0,
    eyeEnd = 0,
    layout = "";
  let current = 0;
  const draw = (p: number) => {
    current = p;
    const edge = (i: number) => 1.1 - (p - (1 - i) * 0.095) / 0.38;
    words.forEach((word, i) => {
      const cut = edge(i) * 100;
      word.style.maskImage =
        cut >= 110 ? "" : `linear-gradient(100deg,black ${cut - 10}%, transparent ${cut + 10}%)`;
    });
    if (!ctx) return;
    if (p <= 0 || p >= 1) {
      if (canvas.width) canvas.width = canvas.height = 0;
      return;
    }
    if (!canvas.width) {
      canvas.width = Math.round(width * pixelScale);
      canvas.height = Math.round(height * pixelScale);
      ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
    }
    ctx.clearRect(0, 0, width, height);
    // Match the camera's power2.inOut vertical travel in hero.tsx.
    const t = clamp((0.02 + 0.36 * p) / 0.3);
    const cy = eyeStart + (eyeEnd - eyeStart) * (t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3);
    const cx = width / 2;
    for (const point of points) {
      const { x, y, at, seed, white } = point;
      const age = (p - at) / (0.39 + seed * 0.09);
      if (age <= 0 || age >= 1) continue;
      const a = age ** 1.8;
      const curl = Math.sin(a * Math.PI);
      const stream = Math.floor(seed * 3);
      const angle = a * (2.1 + stream * 0.74);
      const dx = x - cx,
        dy = y - cy;
      const radius = 1 - a;
      const scatter = (seed * 3 - stream - 0.5) * step * 9 * curl;
      const px = cx + (dx * Math.cos(angle) - dy * Math.sin(angle)) * radius + scatter;
      const py = cy + (dy * Math.cos(angle) + dx * Math.sin(angle)) * radius - curl * height * 0.09;
      const d = step * (1.45 + seed * 0.65) * (1 - a * 0.6);
      const col = Math.floor(seed * 29 + age * 5) % glyphs.length;
      const row = white && age < 0.34 ? 0 : seed < 0.7 ? 1 : 2;
      ctx.globalAlpha = clamp(age * 12) * clamp((1 - age) * 5);
      ctx.drawImage(atlas, col * 20, row * 20, 20, 20, px - d / 2, py - d / 2, d, d);
    }
  };

  function measure(stage: HTMLElement) {
    const section = canvas.parentElement!;
    const block = title.parentElement!;
    width = section.offsetWidth;
    height = section.offsetHeight;
    eyeStart = stage.offsetTop + stage.offsetHeight / 2;
    eyeEnd = window.innerHeight * 0.48;
    const style = getComputedStyle(title);
    const key = [
      width,
      height,
      block.offsetTop,
      style.fontSize,
      ...words.map((w) => w.offsetWidth),
    ].join("/");
    if (layout === key) return;
    layout = key;
    pixelScale = Math.min(2, devicePixelRatio, Math.sqrt(500000 / (width * height)));
    canvas.width = canvas.height = 0;
    points.length = 0;
    step = Math.max(4, Math.round(parseFloat(style.fontSize) / 16));
    const sample = document.createElement("canvas");
    const pen = sample.getContext("2d", { willReadFrequently: true });
    if (!pen) return;
    words.forEach((word, i) => {
      const w = word.offsetWidth,
        h = word.offsetHeight;
      if (!w || !h) return;
      const left = block.offsetLeft + title.offsetLeft + word.offsetLeft;
      const top = block.offsetTop + title.offsetTop + word.offsetTop;
      sample.width = w;
      sample.height = h;
      pen.font = `800 ${style.fontSize} ApertureName, sans-serif`;
      pen.letterSpacing = style.letterSpacing;
      const text = word.textContent || "";
      const m = pen.measureText(text);
      pen.fillText(text, 0, (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, w);
      const pixels = pen.getImageData(0, 0, w, h).data;
      for (let y = 2; y < h; y += step) {
        for (let x = 2; x < w; x += step) {
          if (pixels[(y * w + x) * 4 + 3] < 100) continue;
          const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
          const u = (x + y * 0.176) / (w + h * 0.176);
          const at = (1 - i) * 0.095 + (1.1 - u) * 0.38 + (seed - 0.7) * 0.045;
          points.push({ x: left + x, y: top + y, at, seed, white: !i });
        }
      }
    });
    sample.width = sample.height = 0;
    draw(current);
  }
  function dispose() {
    words.forEach((word) => {
      word.style.maskImage = "";
    });
    canvas.width = canvas.height = atlas.width = atlas.height = 0;
  }
  return { draw, measure, dispose };
}

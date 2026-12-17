import { PUPIL_CLOSED } from "./about-story";

type Point = { x: number; y: number };
type Grain = Point & { distance: number; seed: number; ink: number };
const tau = Math.PI * 2;
function smooth(a: number, b: number, p: number) {
  const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Sample the existing poster, never a WebGL readback. Coordinates are
// relative to the right-hand iris and follow the portrait's 90% crop.
export function portraitGrains(photo: HTMLImageElement) {
  if (!photo.naturalWidth) return [];
  const sample = document.createElement("canvas");
  const ctx = sample.getContext("2d");
  if (!ctx) return [];
  const w = sample.width = 84;
  const h = sample.height = 112;
  ctx.drawImage(photo, -w / 18, -h / 18, w / 0.9, h / 0.9);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  sample.width = sample.height = 0;
  const grains: Grain[] = [];
  for (let i = 0; i < w * h; i++) {
    const x = (i % w + 0.5) / w - 0.5309;
    const y = (Math.floor(i / w) + 0.5) / h - 0.4468;
    const value = pixels[i * 4];
    if (value < 22 || Math.hypot(x * 2, y * 2.2) > 0.96) continue;
    const seed = (i * 0.6180339) % 1;
    const ink = pixels[i * 4 + 1] < value * 0.6 ? 0 : value > 140 ? 2 : 1;
    grains.push({ x, y: y * 4 / 3, distance: Math.hypot(x, y * 4 / 3), ink, seed });
  }
  return grains;
}

// Radius in portrait widths. The CSS feather and the sampled grains
// share the same front, so intact skin stays clear even in reverse.
function front(p: number) {
  return 0.76 * (1 - smooth(0.16, PUPIL_CLOSED, p));
}

export function portraitMask(width: number, p: number) {
  const r = front(p) * width;
  const feather = Math.min(width * 0.12, r * 0.65);
  return `radial-gradient(circle at 53.09% 44.68%, black ${r - feather}px, transparent ${r + feather}px)`;
}

// Travel along the optic axis. The portrait dissolves inward, then the
// camera overtakes the threads and follows them out to the silicon.
// Everything is a function of scroll, including the apparent motion blur.
export function irisFlight(
  ctx: CanvasRenderingContext2D,
  origin: Point & { size: number },
  grains: Grain[],
  p: number
) {
  const { a, d } = ctx.getTransform();
  const w = ctx.canvas.width / a;
  const h = ctx.canvas.height / d;
  const portraitWidth = origin.size / 0.036;
  // One optical axis for both the strands and the expanding aperture.
  const { x, y } = origin;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = "lighter";

  // Break the scan into flecks from the outside in. The bridge of the
  // glasses and the highlights in the eyes are the last points to leave.
  if (p < PUPIL_CLOSED) {
    const radius = front(p);
    const pitch = portraitWidth / 84;
    const close = smooth(0.44, PUPIL_CLOSED, p);
    const ink = 1 - smooth(0.49, PUPIL_CLOSED, p);
    for (const g of grains) {
      const edge = g.distance - radius;
      if (edge < -0.13) continue;
      const scatter = smooth(-0.13, 0.02, edge);
      const drift = smooth(-0.09 + g.seed * 0.08, 0.22 + g.seed * 0.16, edge);
      const age = drift + (1 - drift) * close;
      if (age >= 1) continue;
      const curl = age * (1.6 + g.seed * 1.9);
      const co = Math.cos(curl), si = Math.sin(curl);
      const k = portraitWidth * (1 - age);
      const dx = (g.x * co - g.y * si) * k + (g.seed - 0.5) * pitch * 0.77;
      const dy = (g.y * co + g.x * si) * k;
      const size = Math.max(0.8, pitch * (0.51 - age * 0.3));
      ctx.globalAlpha = scatter * ink * (0.42 + g.seed * 0.58) * (1 - age);
      ctx.fillStyle = age > 0.16 || g.ink === 0 ? "#fc1232" : g.ink === 2 ? "#ffe1dc" : "#af4852";
      ctx.fillRect(dx - size / 2, dy - size / 2, size, size);
    }
  }

  const enter = smooth(0.21, 0.54, p);
  const { exit, inner, outer } = aperture(w, h, p);
  const drive = enter * (0.32 + 0.68 * smooth(0.41, PUPIL_CLOSED, p));
  const lens = Math.min(w, h) * 0.28;
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, lens * 2.4);
  light.addColorStop(0, "#15000800");
  light.addColorStop(0.12, "#a9042077");
  light.addColorStop(0.34, "#7c081f52");
  light.addColorStop(1, "#45000800");
  ctx.globalAlpha = drive;
  ctx.fillStyle = light;
  ctx.fillRect(-x, -y, w, h);

  // Project a ribbon through successive depths. Its three folds follow
  // the iris blades, then unwind around the first die. No logo is scaled.
  const projection = lens * (0.012 + 0.988 * enter);
  const turn = p * 3.8;
  const twist = 2.6 * (1 - exit);
  function point(a: number, t: number, side: number, offset: number) {
    const z = 1 - t;
    // Start every strand inside the erased core, even at its widest
    // angular offset. The feather cuts each curve instead of its tip.
    const r = inner * 0.48 + projection * t * (1 + exit * 7) / (z * 2.2 + 0.048);
    const drift = Math.sin(t * 5 + turn) * 0.21;
    const theta = a + twist * t * t + drift + side * (0.22 + z * 0.47);
    const rho = r * (1 + side * 0.27 + offset * 0.09);
    return {
      x: Math.cos(theta) * rho - r * z * 0.18,
      y: Math.sin(theta) * rho * (1 - exit * 0.44) + r * z * 0.07,
    };
  }
  if (drive > 0) {
    for (let arm = 0; arm < 3; arm++) {
      const a = arm * tau / 3 + turn;
      for (let j = 0; j < 84; j++) {
        const seed = (j * 0.75487766) % 1;
        const side = j / 42 - 1;
        const ripple = Math.sin(j * 0.27 + turn * 2);
        const t0 = ((j * 0.56984029 + 2.4 * p) % 1) * 1.6 - 0.6;
        const fade = smooth(-0.6, -0.15, t0) * (1 - smooth(0.74, 1, t0));
        const silk = j % 3 === 0;
        ctx.globalAlpha = drive * fade * (0.32 + 0.51 * seed);
        ctx.lineWidth = silk ? (1.2 + seed * 10) : (0.65 + seed);
        ctx.strokeStyle = silk ? "#c30b232c" : j % 13 === 0 ? "#ffafa889" : "#f5143682";
        ctx.beginPath();
        for (let k = 0; k <= 15; k++) {
          const t = Math.min(1, Math.max(0, t0 + k / 15 * (0.18 + seed * 0.43)));
          const q = point(a, t, side + 0.11 * ripple, seed);
          ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
      }
    }

    // Short bright flecks overtake the longer, dimmer fibers.
    for (let j = 0; j < 540; j++) {
      const seed = (j * 0.61803399) % 1;
      const t = (seed + p * 2.35) % 1;
      const z = 1 - t;
      const a = j * 2.784 + turn;
      const r = (0.06 + (j * 0.1279) % 1) * projection / (2.2 * z + 0.05);
      const length = r * (0.003 + 0.016 * t * t);
      const dx = Math.cos(a) * r;
      const dy = Math.sin(a) * r;
      ctx.globalAlpha = drive * smooth(0, 0.18, t) * smooth(0, 0.11, z);
      ctx.strokeStyle = j % 8 ? "#fa213996" : "#ffcac4bd";
      ctx.lineWidth = 0.8 + seed;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + Math.cos(a + 0.45) * length, dy + Math.sin(a + 0.45) * length);
      ctx.stroke();
    }
  }
  // Keep the pupil itself visible through the converging light.
  if (drive > 0 && p < PUPIL_CLOSED) {
    const clear = origin.size * 1.4 * (1 - smooth(0.42, PUPIL_CLOSED, p));
    const lens = ctx.createRadialGradient(0, 0, 0, 0, 0, clear);
    lens.addColorStop(0.25, "#000");
    lens.addColorStop(1, "#0000");
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    ctx.fillStyle = lens;
    ctx.fillRect(-clear, -clear, clear * 2, clear * 2);
  }
  // Clear the fibers gradually using the same limits as the Skills mask.
  if (outer > 0) {
    const feather = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
    feather.addColorStop(0, "#000");
    feather.addColorStop(1, "#0000");
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    ctx.fillStyle = feather;
    ctx.fillRect(-outer, -outer, outer * 2, outer * 2);
  }
  ctx.restore();
}

export function aperture(w: number, h: number, p: number) {
  const exit = smooth(0.56, 0.82, p);
  const radius = Math.hypot(w, h) * exit ** 1.6;
  const feather = Math.min(radius * 0.64, Math.min(w, h) * 0.21);
  return { exit, inner: radius - feather, outer: radius + feather };
}

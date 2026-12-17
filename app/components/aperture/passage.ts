import { drawCrow, loadCrowAtlas } from "./crow-engine";

type Point = { x: number; y: number };
const tau = Math.PI * 2;
const seeds = Array.from({ length: 192 }, (_, i) => {
  const noise = (n: number) => {
    const v = Math.sin(i * 73.17 + n * 127.1) * 43758.5453;
    return v - Math.floor(v);
  };
  return { a: noise(1), b: noise(2), c: noise(3), d: noise(4) };
});

// The same field carries light through silicon, separates into the city's
// windows, then lifts off the skyline. Absolute scroll is the only clock.
export function passage(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  loadCrowAtlas();
  const moon = new Image();
  moon.src = "/images/blood-moon.webp";
  let w = 0;
  let h = 0;
  const resize = (width: number, height: number) => {
    w = width;
    h = height;
    // At most 1.8 MB of RGBA pixels, independent of device pixel ratio.
    const ratio = Math.min(1.2, Math.sqrt(440000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  };

  function draw(scene: string, p: number, focus: Point, variant: number) {
    if (!ctx || !w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const reach = Math.hypot(w, h);
    const m = Math.min(w, h);
    const energy = Math.sin(Math.PI * p) ** 2;
    const sky = scene === "signals" || scene === "testimonials" || scene === "games";
    const stamp = scene === "education";
    const road = scene === "work" && variant === 2;
    const logs = scene === "work" && variant === 1;
    const turn = scene === "skills" ? -0.66 : road ? 0 : scene === "experience" ? 0.24 : -0.08;
    ctx.save();
    ctx.translate(focus.x, focus.y);
    const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * (0.13 + p * 0.58));
    bloom.addColorStop(0, "#f74a4466");
    bloom.addColorStop(0.16, "#9b00174d");
    bloom.addColorStop(0.6, "#45071525");
    bloom.addColorStop(1, "#20000000");
    ctx.fillStyle = bloom;
    ctx.fillRect(-w, -h, 2 * w, 2 * h);
    if (sky && scene !== "testimonials" && moon.naturalWidth) {
      const r = m * (scene === "games" ? 0.07 + p * 0.43 : 0.17 + p * p * 0.95);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
      ctx.clip();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(moon, -r, -r, 2 * r, 2 * r);
      ctx.restore();
    }

    // Parallel etched tracks bend into the next plane. Perspective is
    // evaluated in canvas space and never scales a DOM backing store.
    ctx.rotate(turn * (1 - p));
    ctx.lineCap = "round";
    for (let i = 0; i < seeds.length; i++) {
      const { a, b, c, d } = seeds[i];
      const z = Math.max(0.12, 1.12 + c - p * 1.7);
      const depth = 1 / z;
      const a0 = a * tau + (sky ? p * 1.65 : 0);
      const radius = m * (0.025 + 0.3 * b) * depth;
      let x = Math.cos(a0) * radius;
      let y = Math.sin(a0) * radius;
      if (stamp) {
        x = (a - 0.5) * w * (0.1 + p * 1.85);
        y = (b - 0.5) * h * (0.12 + p) + p * p * h * 0.25;
      } else if (logs) {
        y = (Math.floor(b * 23) - 11) * m * 0.026 * depth;
      } else if (road) {
        x = (a > 0.5 ? 1 : -1) * radius * (0.35 + d);
        y = radius * 0.75;
      }
      ctx.globalAlpha = (0.12 + 0.8 * d) * Math.min(1, z * 2);
      ctx.strokeStyle = d > 0.9 ? "#ff9780" : "#e62235";
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = Math.min(3, 0.55 + depth * 0.3);
      if (sky) {
        if (i % 10 === 0 && i < 140) {
          const flight = scene === "testimonials" ? 1 : -1;
          drawCrow(ctx, {
            x: x + flight * w * (p - 0.5) * 0.75,
            y: y - m * p * 0.24,
            vx: flight,
            vy: -0.23,
            size: m * (0.014 + d * 0.048) * Math.min(4, depth),
            depth: 1,
            alpha: 0.96,
            phase: p * 17 + i * 3.1,
            hz: 0,
            glide: 0,
            gliding: false,
            modeLeft: 0,
            seed: i,
            age: 0,
          });
        } else {
          ctx.fillRect(x, y, depth * 0.85, depth * 0.35);
        }
      } else if (stamp) {
        // Drops from the seal settle into seven rows of lit windows.
        const k = energy * p;
        const tx = ((Math.floor(a * 28) - 14) * w) / 28;
        ctx.fillRect(x + (tx - x) * k, y, 1.5 + d * 3, 1.5 + b * b * p * h * 0.14);
      } else {
        const len = (0.02 + b * 0.23) * energy;
        ctx.beginPath();
        ctx.moveTo(x, y);
        if (logs) ctx.lineTo(x + (a - 0.5) * w * len, y);
        else if (road) ctx.lineTo(x * (1 + len), y * (1 + len));
        else {
          ctx.lineTo(x * (1 + len), y * (1 + len));
          if (i % 3 === 0) {
            ctx.lineTo(x * (1 + len) + Math.sign(x) * m * len * 0.12, y * (1 + len));
            ctx.fillRect(x - 1.3, y - 1.3, 2.6, 2.6);
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return { resize, draw };
}

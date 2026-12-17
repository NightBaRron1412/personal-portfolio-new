import { drawCrow, loadCrowAtlas, wingStroke } from "./crow-engine";

type Point = { x: number; y: number };
const tau = Math.PI * 2;

// The two scenes sample opposite sides of the same moving curve. The
// canvas only carries the light scattered along it and the crossing birds.
export function passage(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  loadCrowAtlas();
  let w = 0;
  let h = 0;
  function resize(width: number, height: number) {
    if (!ctx || !width || !height) return;
    w = width;
    h = height;
    const ratio = Math.min(1.2, Math.sqrt(440000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  }

  function draw(scene: string, p: number, focus: Point, variant: number) {
    const m = Math.min(w, h);
    const sky = scene === "signals" || scene === "testimonials" || scene === "games";
    const side = scene === "experience" || variant === 1 ? -1 : 1;
    const x = focus.x * 0.64 + w * (0.18 + side * 0.16);
    const y = h + Math.max(h * 0.24, w * 0.45);
    const softness = m * 0.23;
    const far = Math.hypot(Math.max(x, w - x), y);
    const radius = y - h - softness + (far - y + h + 2 * softness) * p;
    const mask = (incoming: boolean) => {
      const a = incoming ? "black" : "transparent";
      const b = incoming ? "transparent" : "black";
      const offset = (incoming ? -1 : 1) * softness * 0.25;
      const center = `calc(50% + ${x - w / 2}px) ${y}px`;
      return `radial-gradient(circle at ${center}, ${a} ${Math.max(0, radius + offset - softness)}px, ${b} ${radius + offset + softness}px)`;
    };
    if (ctx && w && h) {
      ctx.clearRect(0, 0, w, h);
      const r = Math.max(1, radius);
      const light = ctx.createRadialGradient(
        x,
        y,
        Math.max(0, r - softness * 2),
        x,
        y,
        r + softness * 2
      );
      light.addColorStop(0, "#84001100");
      light.addColorStop(0.39, "#ae071a17");
      light.addColorStop(0.5, "#cd13242d");
      light.addColorStop(0.67, "#81051512");
      light.addColorStop(1, "#54000c00");
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
      if (sky) {
        for (let i = 0; i < 9; i++) {
          const d = (i * 0.618) % 1;
          const t = p * (0.86 + d * 0.28);
          const dx = (t - 0.5) * w * 1.5 + Math.sin(i * 5) * w * 0.37;
          const dy = Math.sin(t * Math.PI + i) * m * 0.16;
          const flight = scene === "testimonials" ? 1 : -1;
          drawCrow(ctx, {
            x: w / 2 + flight * dx,
            y: h * (1.08 - t * 1.14) + dy,
            vx: flight,
            vy: -0.36 - 0.2 * Math.cos(t * tau + i),
            size: m * (0.024 + d * d * 0.11) * (0.55 + p),
            depth: d,
            alpha: 0.96,
            ...wingStroke(t * 4, i),
            hz: 0,
            gliding: false,
            modeLeft: 0,
            seed: i,
            age: 0,
          });
        }
      }
    }
    return { incoming: mask(true), outgoing: mask(false) };
  }
  return { resize, draw };
}

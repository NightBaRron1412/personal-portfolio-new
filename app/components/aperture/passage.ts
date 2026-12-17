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

  // Continue the solver's threads across the frame. At the circuit board,
  // they turn into parallel copper tracks and run toward the data sheet.
  function traces(p: number, copper: boolean) {
    const angle = copper ? -1.32 : 0.24;
    const span = Math.abs(w * Math.cos(angle)) + Math.abs(h * Math.sin(angle));
    const depth = Math.min(w, h) * 0.19;
    const cursor = (p - 0.5) * (span + 2.4 * depth);
    const mask = (incoming: boolean) => {
      const at = cursor + (incoming ? -0.38 : 0.38) * depth;
      const from = incoming ? "black" : "transparent";
      const to = incoming ? "transparent" : "black";
      return `linear-gradient(${angle + Math.PI / 2}rad, ${from} calc(50% + ${at - depth}px), ${to} calc(50% + ${at + depth}px))`;
    };
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(angle);
      ctx.translate(cursor, 0);
      const reach = Math.hypot(w, h);
      const spill = ctx.createLinearGradient(-depth, 0, depth, 0);
      spill.addColorStop(0, "#43041400");
      spill.addColorStop(0.5, "#a510202e");
      spill.addColorStop(1, "#43041400");
      ctx.fillStyle = spill;
      ctx.fillRect(-depth, -reach, depth * 2, reach * 2);
      const count = copper ? 26 : 42;
      for (let i = 0; i < count; i++) {
        const id = i / count - 0.5;
        const phase = p * tau + id * 5;
        const offset = id * depth * 0.94;
        const pulse = Math.sin(i * 19.72 + p * 8);
        ctx.strokeStyle = `rgba(255, ${55 + pulse * 35}, 85, ${0.22 + pulse * 0.16})`;
        ctx.lineWidth = i % 6 === 0 ? 1.45 : 0.65;
        ctx.beginPath();
        if (copper) {
          const bend = (0.52 - p) * w + id * depth;
          const distance = depth * (0.24 + 0.14 * pulse);
          ctx.moveTo(offset, -reach);
          ctx.lineTo(offset, bend);
          ctx.lineTo(offset + distance, bend + distance);
          ctx.lineTo(offset + distance, reach);
        } else {
          ctx.moveTo(offset, -reach);
          const arc = depth * Math.sin(phase);
          ctx.bezierCurveTo(arc * 1.9, -reach * 0.24, -arc, 0, offset * 0.3, 0);
          ctx.bezierCurveTo(arc, 0, -arc * 1.9, reach * 0.24, -offset, reach);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    return { incoming: mask(true), outgoing: mask(false) };
  }

  function draw(scene: string, p: number, focus: Point, variant: number) {
    if ((scene === "work" && variant === 0) || scene === "experience") {
      return traces(p, scene === "experience");
    }
    const m = Math.min(w, h);
    const sky = scene === "signals" || scene === "testimonials" || scene === "games";
    const side = variant === 1 ? -1 : 1;
    // The die and live figures share an optical axis. Carry the experiment
    // out through its center, then take the view back to the horizon.
    const iris = scene === "skills" || (scene === "work" && variant === 1);
    // Open the seal into the skyline. The next chapter follows the moon
    // back across the city, and the flock lifts the last quote away.
    const lens = iris || scene === "education" || scene === "signals";
    const x = lens ? focus.x : focus.x * 0.64 + w * (0.18 + side * 0.16);
    const y = lens ? focus.y : h + Math.max(h * 0.24, w * 0.45);
    const softness = m * (lens ? 0.14 : 0.23);
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    const start = lens ? 0 : y - h - softness;
    const travel = lens ? p * (1.38 - 0.38 * p) : p;
    const radius = start + (far + softness - start) * travel;
    const mask = (incoming: boolean) => {
      const a = incoming ? "black" : "transparent";
      const b = incoming ? "transparent" : "black";
      const spread = Math.min(softness, radius * 0.75, Math.max(0, far + softness - radius));
      const offset = (incoming ? -1 : 1) * spread * 0.36;
      const center = `calc(50% + ${x - w / 2}px) ${y}px`;
      return `radial-gradient(circle at ${center}, ${a} ${Math.max(0, radius + offset - spread)}px, ${b} ${radius + offset + spread}px)`;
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
      if (iris) {
        // Fine twisted filaments follow the moving aperture. Three denser
        // sectors echo the iris. Batch each shade into a single stroke.
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(side * p * 1.1);
        const depth = Math.min(r * 0.6, softness * 1.55);
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath();
          ctx.strokeStyle = ["#9f0d2750", "#ff18395c", "#ff949979"][layer];
          ctx.lineWidth = layer === 2 ? 1.25 : 0.8;
          const n = [222, 111, 33][layer];
          for (let j = 0; j < n; j++) {
            const a = (j * tau) / n + layer * 0.018;
            const seed = (j * 0.61803) % 1;
            const fan = (0.54 + 0.46 * Math.cos(a * 3)) * (0.25 + seed * 0.75);
            const inner = r - depth * (0.1 + fan);
            const outer = r + depth * (0.2 + seed * 0.7);
            const bend = ((side * depth) / r) * fan;
            ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
            ctx.quadraticCurveTo(
              Math.cos(a + bend) * r,
              Math.sin(a + bend) * r,
              Math.cos(a + 1.2 * bend) * outer,
              Math.sin(a + 1.2 * bend) * outer
            );
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      if (sky) {
        for (let i = 0; i < 9; i++) {
          const d = (i * 0.618) % 1;
          const t = p * (0.86 + d * 0.28);
          const dx = (t - 0.5) * w * 1.5 + Math.sin(i * 5) * w * 0.37;
          const dy = Math.sin(t * Math.PI + i) * m * 0.16;
          const flight = scene === "testimonials" ? 1 : -1;
          const bank = scene === "signals";
          const fromMoon = 1 - (1 - Math.min(1, t)) ** 2;
          drawCrow(ctx, {
            x: bank ? x + (-w * t * 1.18 + Math.sin(i) * w * 0.35) * fromMoon : w / 2 + flight * dx,
            y: bank ? y + fromMoon * (dy + h * (0.62 * d - 0.13)) : h * (1.08 - t * 1.14) + dy,
            vx: flight,
            vy: -0.36 - 0.2 * Math.cos(t * tau + i),
            size: m * (0.024 + d * d * 0.11) * (bank ? 0.12 + p * 2.1 : 0.55 + p),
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

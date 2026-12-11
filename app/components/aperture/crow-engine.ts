/**
 * Crows on a 2D canvas, drawn from a sprite atlas of a real raven's wingbeat.
 *
 * Flight alternates flapping and gliding with a wandering climb and dive, birds
 * travel in loose groups, and now and then one dissolves into drifting feathers
 * and embers, like Itachi's crow genjutsu. The canvas carries a crimson
 * drop-shadow in CSS that rims every silhouette in one pass.
 */

type Pt = readonly [number, number];

/**
 * Sprite atlas baked from the CC0 raven by Teh_Bucket (OpenGameArt), rendered in
 * Blender with a dark crimson-rimmed material: one 17-frame wingbeat seen three
 * quarters from the front and below (cruise), and one seen nearly head on (toward),
 * for birds flying at the viewer. Frames are trimmed to a shared box per row; ax/ay
 * is the body's center inside a cell. See THIRD_PARTY_NOTICES.md.
 */
const ATLAS_SRC = "/crows/crow-atlas.webp";
const ATLAS = {
  cruise: { y: 0, w: 197, h: 193, frames: 17, ax: 91, ay: 106 },
  toward: { y: 193, w: 281, h: 177, frames: 17, ax: 135, ay: 95 },
} as const;
/** Rendered pixels per Blender unit; the raven is about 1.7 units from beak to tail. */
const PX_PER_UNIT = 320 / 4.6;
const RAVEN_LENGTH = 1.69;
/** Cruise frame with the wings spread nearly level, held while gliding. */
const GLIDE_FRAME = 12;

let atlas: HTMLImageElement | null = null;
let atlasLoading = false;
/** Start loading the atlas once; birds are drawn as soon as it decodes. */
export function loadCrowAtlas() {
  if (atlas || atlasLoading || typeof Image === "undefined") return;
  atlasLoading = true;
  const img = new Image();
  img.decoding = "async";
  img.src = ATLAS_SRC;
  img
    .decode()
    .then(() => {
      atlas = img;
    })
    .catch(() => {
      atlasLoading = false;
    });
}

export type Crow = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Pixels per body unit (body is about 1.45 units long, wingspan about 3). */
  size: number;
  depth: number;
  alpha: number;
  phase: number;
  hz: number;
  glide: number;
  gliding: boolean;
  modeLeft: number;
  seed: number;
  age: number;
  /** Burst birds: lifetime and size growth (toward the viewer). */
  life?: number;
  grow?: number;
  /** Ambient birds: wait offscreen before entering; dissolve into feathers at this age. */
  wait?: number;
  dissolveAt?: number;
  molt?: number;
  dead?: boolean;
};

export type Feather = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  len: number;
  age: number;
  life: number;
  sway: number;
  ember?: boolean;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A feather blade from base to tip: tapered root, widest past the middle, rounded tip. */
function blade(ctx: CanvasRenderingContext2D, b: Pt, t: Pt, w: number) {
  const dx = t[0] - b[0];
  const dy = t[1] - b[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * w;
  const ny = (dx / len) * w;
  const at = (k: number, side: number): Pt => [b[0] + dx * k + nx * side, b[1] + dy * k + ny * side];
  const l1 = at(0.55, 1.15);
  const r1 = at(0.55, -1.15);
  const l2 = at(0.97, 0.75);
  const r2 = at(0.97, -0.75);
  ctx.moveTo(b[0] + nx * 0.5, b[1] + ny * 0.5);
  ctx.quadraticCurveTo(l1[0], l1[1], l2[0], l2[1]);
  ctx.quadraticCurveTo(t[0] + dx * 0.03 / len, t[1] + dy * 0.03 / len, r2[0], r2[1]);
  ctx.quadraticCurveTo(r1[0], r1[1], b[0] - nx * 0.5, b[1] - ny * 0.5);
  ctx.closePath();
}

/**
 * Draw one crow from the atlas: the wingbeat frame follows its flap phase (a held,
 * wings-spread frame while gliding), it faces its direction of travel and pitches
 * with its climb or dive.
 */
export function drawCrow(ctx: CanvasRenderingContext2D, c: Crow, row: keyof typeof ATLAS = "cruise") {
  if (!atlas) return;
  const r = ATLAS[row];
  const turn = (((c.phase / (Math.PI * 2)) % 1) + 1) % 1;
  const frame = row === "cruise" && c.glide > 0.55 ? GLIDE_FRAME : Math.floor(turn * r.frames) % r.frames;
  const facing = c.vx >= 0 ? 1 : -1;
  const pitch = clamp(Math.atan2(c.vy, Math.abs(c.vx) + 1e-3), -0.5, 0.5) * 0.7;
  // size is pixels per old body unit (1.45 units beak to tail)
  const k = (c.size * 1.45) / (RAVEN_LENGTH * PX_PER_UNIT);
  ctx.save();
  ctx.globalAlpha = c.alpha;
  ctx.translate(c.x, c.y);
  ctx.scale(facing * k, k);
  ctx.rotate(pitch);
  ctx.drawImage(atlas, frame * r.w, r.y, r.w, r.h, -r.ax, -r.ay, r.w, r.h);
  ctx.restore();
}

/** A loose contour feather, or a crimson ember from the genjutsu. */
export function drawFeather(ctx: CanvasRenderingContext2D, f: Feather) {
  const k = f.age / f.life;
  const a = k < 0.1 ? k / 0.1 : k > 0.65 ? Math.max(0, 1 - (k - 0.65) / 0.35) : 1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(f.x, f.y);
  if (f.ember) {
    ctx.fillStyle = "#ff3347";
    ctx.beginPath();
    ctx.arc(0, 0, f.len, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.rotate(f.rot);
  ctx.scale(f.len, f.len);
  ctx.fillStyle = "#0b0204";
  ctx.beginPath();
  blade(ctx, [-0.5, 0], [0.5, 0], 0.2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 70, 90, 0.35)";
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  ctx.moveTo(-0.6, 0);
  ctx.lineTo(0.45, 0);
  ctx.stroke();
  ctx.restore();
}

function stepFeather(f: Feather, dt: number) {
  f.age += dt;
  if (f.ember) {
    f.vy -= 18 * dt;
    f.vx *= 1 - dt * 0.8;
  } else {
    // drag toward a slow terminal fall, swaying side to side as it rocks
    f.vx += (Math.sin(f.age * 2.6 + f.sway) * 38 - f.vx) * Math.min(1, dt * 2.2);
    f.vy += (34 - f.vy) * Math.min(1, dt * 1.4);
    f.rot += f.spin * dt + Math.cos(f.age * 2.6 + f.sway) * dt * 1.4;
    f.spin *= 1 - dt * 0.6;
  }
  f.x += f.vx * dt;
  f.y += f.vy * dt;
}

/** Break a bird into feathers and a few embers, carrying some of its momentum. */
function dissolve(c: Crow, out: Feather[], feathers: number, embers = true) {
  const s = c.size;
  for (let i = 0; i < feathers; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(0.1, 0.9) * s;
    out.push({
      x: c.x + Math.cos(a) * r,
      y: c.y + Math.sin(a) * r * 0.7,
      vx: c.vx * 0.35 + Math.cos(a) * rand(20, 90),
      vy: c.vy * 0.35 + Math.sin(a) * rand(20, 70) - 20,
      rot: rand(0, Math.PI * 2),
      spin: rand(-5, 5),
      len: s * rand(0.22, 0.4),
      age: 0,
      life: rand(2.2, 3.6),
      sway: rand(0, 10),
    });
  }
  for (let i = 0; embers && i < Math.ceil(feathers / 2); i++) {
    out.push({
      x: c.x + rand(-0.4, 0.4) * s,
      y: c.y + rand(-0.3, 0.3) * s,
      vx: rand(-40, 40),
      vy: rand(-50, -10),
      rot: 0,
      spin: 0,
      len: rand(0.8, 1.8),
      age: 0,
      life: rand(0.8, 1.6),
      sway: 0,
      ember: true,
    });
  }
}

/** Advance flap phase, flap/glide switching and the wandering flight path. */
export function stepCrow(c: Crow, dt: number, t: number, speed: number) {
  c.age += dt;
  c.modeLeft -= dt;
  if (c.modeLeft <= 0) {
    c.gliding = !c.gliding;
    c.modeLeft = c.gliding ? rand(0.7, 1.8) : rand(1.1, 2.8);
  }
  c.glide = clamp(c.glide + (c.gliding ? dt * 2.2 : -dt * 3), 0, 1);
  c.phase += dt * Math.PI * 2 * c.hz * (1 - c.glide * 0.92);

  const dir = c.vx >= 0 ? 1 : -1;
  const wander = Math.sin(t * 0.45 + c.seed) * 0.16 + Math.sin(t * 1.1 + c.seed * 3) * 0.06;
  const climb = c.gliding ? 0.07 : -0.05;
  const targetVy = speed * (wander + climb);
  c.vy += (targetVy - c.vy) * Math.min(1, dt * 1.6);
  c.vx = dir * speed * (c.gliding ? 1.06 : 1);
  c.x += c.vx * dt;
  c.y += c.vy * dt;
}

/** Ambient sky: small groups of crows crossing the upper frame at varied depths. */
export class CrowSky {
  private crows: Crow[] = [];
  private feathers: Feather[] = [];
  private w = 0;
  private h = 0;
  private t = 0;
  private count = 5;
  private cooldown = 0;

  resize(w: number, h: number) {
    const first = this.w === 0;
    this.w = w;
    this.h = h;
    if (first) {
      this.count = w < 640 ? 3 : 6;
      // open on a group already in view, the rest arrive soon after
      this.spawnGroup(Math.min(3, this.count), true);
    }
  }

  private unit() {
    return clamp(this.w / 1400, 0.6, 1.15);
  }

  private spawnGroup(n: number, inView: boolean) {
    const dir = Math.random() < 0.6 ? 1 : -1;
    const depth = rand(0.15, 1);
    const y = rand(0.1, 0.38) * this.h;
    const seed = rand(0, 100);
    const wait = inView ? 0 : rand(0.3, 2.5);
    const lead = lerp(38, 84, depth) * this.unit();
    const x0 = inView ? rand(0.15, 0.6) * this.w : dir > 0 ? -lead * 1.6 : this.w + lead * 1.6;
    for (let i = 0; i < n; i++) {
      const d = clamp(depth + rand(-0.18, 0.12), 0, 1);
      const size = lerp(38, 84, d) * this.unit();
      // followers trail behind and to the side of the leader
      const back = i === 0 ? 0 : rand(1.3, 2.6) * lead * i * 0.8;
      this.crows.push({
        x: x0 - dir * back,
        y: y + (i === 0 ? 0 : rand(-0.9, 0.9) * lead),
        vx: dir,
        vy: 0,
        size,
        depth: d,
        alpha: lerp(0.9, 1, d),
        phase: rand(0, Math.PI * 2),
        hz: rand(2.5, 3.3),
        glide: 0,
        gliding: Math.random() < 0.3,
        modeLeft: rand(0.4, 2.2),
        seed: seed + rand(-0.35, 0.35),
        age: 0,
        wait,
        dissolveAt: Math.random() < 0.28 ? rand(3.5, 9) : undefined,
        molt: rand(4, 12),
      });
    }
  }

  step(dt: number) {
    this.t += dt;
    for (const c of this.crows) {
      if (c.wait && c.wait > 0) {
        c.wait -= dt;
        continue;
      }
      stepCrow(c, dt, this.t, lerp(48, 105, c.depth) * this.unit());
      if (c.y < this.h * 0.11) c.vy = Math.abs(c.vy) * 0.5;
      if (c.y > this.h * 0.5) c.vy = -Math.abs(c.vy) * 0.5;
      const margin = c.size * 2.5;
      const onScreen = c.x > margin && c.x < this.w - margin;
      if (c.x < -margin * 2 || c.x > this.w + margin * 2) c.dead = true;
      if (c.dissolveAt !== undefined && c.age > c.dissolveAt && onScreen) {
        dissolve(c, this.feathers, Math.round(lerp(7, 12, c.depth)));
        c.dead = true;
      }
      if (c.molt !== undefined && c.age > c.molt && onScreen) {
        // the odd loose feather drifting down from the flock
        dissolve(c, this.feathers, 1, false);
        c.molt = c.age + rand(6, 14);
      }
    }
    this.crows = this.crows.filter((c) => !c.dead);
    for (const f of this.feathers) stepFeather(f, dt);
    this.feathers = this.feathers.filter((f) => f.age < f.life);

    this.cooldown -= dt;
    const free = this.count - this.crows.length;
    if (free > 0 && this.cooldown <= 0) {
      this.spawnGroup(Math.min(free, 1 + Math.floor(Math.random() * 3)), false);
      this.cooldown = rand(1.5, 4);
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.clearRect(0, 0, this.w, this.h);
    const live = this.crows.filter((c) => !c.wait || c.wait <= 0).sort((a, b) => a.depth - b.depth);
    for (const c of live) drawCrow(ctx, c);
    for (const f of this.feathers) drawFeather(ctx, f);
  }
}

/** A murder of crows scattering out of a point, flying past the viewer and breaking into feathers. */
export class CrowBurst {
  private crows: Crow[] = [];
  private feathers: Feather[] = [];
  private w = 0;
  private h = 0;

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
  }

  get active() {
    return this.crows.length > 0 || this.feathers.length > 0;
  }

  burst(fx: number, fy: number, count: number) {
    const ox = fx * this.w;
    const oy = fy * this.h;
    const unit = clamp(this.w / 1400, 0.6, 1.2);
    this.feathers = [];
    this.crows = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + rand(-0.3, 0.3);
      const speed = rand(260, 520) * unit;
      return {
        x: ox + rand(-20, 20),
        y: oy + rand(-14, 14),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.65 - 60,
        size: rand(5, 9) * unit,
        depth: rand(0, 1),
        alpha: 0,
        phase: rand(0, Math.PI * 2),
        hz: rand(4.2, 5.4),
        glide: 0,
        gliding: false,
        modeLeft: 99,
        seed: rand(0, 100),
        age: -rand(0, 0.25),
        life: rand(1.1, 1.6),
        grow: rand(55, 110) * unit,
      };
    });
  }

  step(dt: number) {
    for (const c of this.crows) {
      c.age += dt;
      if (c.age < 0) continue;
      const k = c.age / (c.life ?? 1);
      c.vx *= 1 + dt * 0.9;
      c.vy = c.vy * (1 + dt * 0.9) - dt * 40;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.phase += dt * Math.PI * 2 * c.hz;
      c.size = lerp(c.size, c.grow ?? 80, Math.min(1, dt * 1.6));
      c.alpha = Math.min(1, k / 0.15);
      if (k >= 1) {
        // the genjutsu breaks: each bird scatters into feathers
        dissolve(c, this.feathers, 6);
        c.dead = true;
      }
    }
    this.crows = this.crows.filter((c) => !c.dead);
    for (const f of this.feathers) stepFeather(f, dt);
    this.feathers = this.feathers.filter((f) => f.age < f.life);
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.clearRect(0, 0, this.w, this.h);
    const live = this.crows.filter((c) => c.age >= 0).sort((a, b) => a.size - b.size);
    for (const c of live) drawCrow(ctx, c, "toward");
    for (const f of this.feathers) drawFeather(ctx, f);
  }
}

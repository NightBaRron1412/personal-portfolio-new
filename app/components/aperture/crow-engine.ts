/**
 * Procedural crows on a 2D canvas.
 *
 * Each bird is a small rig seen from below and to the side, the way crows look
 * overhead. The wing is a planform (covert area with scalloped secondaries) plus
 * five separate primary feathers, split at the wrist: the arm rotates at the
 * shoulder and the hand rotates again with a phase lag, so the fingered tips whip
 * and fold on the upstroke like a real wingbeat. The tail is a fan of six
 * feathers. Surfaces carry a faint crimson sheen, and the canvas has a crimson
 * drop-shadow in CSS that rims the whole silhouette in one pass.
 *
 * Flight alternates flapping and gliding with a wandering climb and dive, birds
 * travel in loose groups, and now and then one dissolves into drifting feathers,
 * like Itachi's crow genjutsu.
 */

type Pt = readonly [number, number];

/** Covert area of the wing: [forward x, span s]. Primaries are drawn separately. */
const WING: Pt[] = [
  [0.14, 0.03],
  [0.22, 0.3],
  [0.26, 0.6],
  [0.17, 0.8],
  [0.06, 0.97],
  [-0.06, 1.03],
  [-0.2, 0.99],
  [-0.33, 0.92],
  [-0.44, 0.82],
  [-0.47, 0.74],
  [-0.43, 0.68],
  [-0.47, 0.61],
  [-0.43, 0.55],
  [-0.46, 0.48],
  [-0.41, 0.41],
  [-0.42, 0.33],
  [-0.36, 0.24],
  [-0.31, 0.13],
  [-0.21, 0.03],
];
/** Scalloped trailing edge: secondaries' tips stay sharp. */
const WING_SHARP = new Set([9, 10, 11, 12, 13, 14, 15]);
const WRIST = 0.6;
/** Primary feathers: base and tip in the planform, and half-width. Leading one first. */
const PRIMARIES: [Pt, Pt, number][] = [
  [[0.03, 0.88], [-0.04, 1.37], 0.048],
  [[-0.06, 0.88], [-0.14, 1.35], 0.058],
  [[-0.16, 0.85], [-0.25, 1.29], 0.062],
  [[-0.26, 0.81], [-0.35, 1.2], 0.062],
  [[-0.35, 0.76], [-0.45, 1.08], 0.058],
];

/** Body silhouette, canvas y down: heavy beak, round head, throat, deep chest. */
const BODY: Pt[] = [
  [0.68, 0.028],
  [0.56, -0.035],
  [0.48, -0.075],
  [0.42, -0.1],
  [0.35, -0.104],
  [0.28, -0.088],
  [0.18, -0.105],
  [-0.06, -0.098],
  [-0.26, -0.06],
  [-0.4, -0.03],
  [-0.4, 0.045],
  [-0.24, 0.09],
  [0.02, 0.125],
  [0.2, 0.11],
  [0.3, 0.075],
  [0.4, 0.05],
  [0.5, 0.045],
  [0.57, 0.04],
];
/** Tail feathers: tip [x, sideways z], all rooted at the rump. */
const TAIL_TIPS: Pt[] = [
  [-0.66, -0.24],
  [-0.71, -0.15],
  [-0.74, -0.05],
  [-0.74, 0.05],
  [-0.71, 0.15],
  [-0.66, 0.24],
];
const EYE: Pt = [0.415, -0.055];

/**
 * Camera elevation (~30° below the bird) and a slight yaw: the span axis z shows on
 * screen, so the wings spread, fold and sweep through depth as they beat.
 */
const SIN_E = Math.sin(0.5);
const COS_E = Math.cos(0.5);
const YAW = 0.12;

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

function smoothPath(ctx: CanvasRenderingContext2D, pts: Pt[], sharp?: Set<number>) {
  const n = pts.length;
  const mid = (i: number): Pt => {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const start = mid(n - 1);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(i);
    if (sharp?.has(i)) {
      ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineTo(m[0], m[1]);
    } else {
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
    }
  }
  ctx.closePath();
}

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

type Pose = { arm: number; hand: number; fold: number; bob: number };

/** Project a planform point [x, s] of one wing. side: +1 near (toward the camera), -1 far. */
function wingProject(p: Pose, side: number) {
  const ca = Math.cos(p.arm);
  const sa = Math.sin(p.arm);
  const ch = Math.cos(p.arm + p.hand);
  const sh = Math.sin(p.arm + p.hand);
  return ([x, s]: Pt): Pt => {
    let up: number;
    let span: number;
    if (s <= WRIST) {
      up = s * sa;
      span = s * ca;
    } else {
      const d = (s - WRIST) * p.fold;
      up = WRIST * sa + d * sh;
      span = WRIST * ca + d * ch;
    }
    const z = (span + 0.07) * side;
    // the hand sweeps back as it folds on the upstroke
    const sweep = s > WRIST ? (1 - p.fold) * (s - WRIST) * 1.1 : 0;
    return [x - sweep + z * YAW, -up * COS_E + z * SIN_E + p.bob];
  };
}

function pose(c: Crow): Pose {
  const p = c.phase;
  // flapping: big shoulder stroke, lagging wrist, hand folds on the upstroke
  const fArm = 0.18 + 0.9 * Math.sin(p);
  const fHand = -0.15 + 0.5 * Math.sin(p - 1.1);
  const fFold = 1 - 0.3 * Math.max(0, Math.cos(p));
  const fBob = -0.045 * Math.cos(p);
  // gliding: wings held in a shallow dihedral, fingers spread
  const g = c.glide;
  return {
    arm: lerp(fArm, 0.16, g),
    hand: lerp(fHand, -0.14, g),
    fold: lerp(fFold, 1, g),
    bob: lerp(fBob, 0, g),
  };
}

function drawWing(ctx: CanvasRenderingContext2D, p: Pose, side: number, detail: boolean) {
  const proj = wingProject(p, side);
  const near = side > 0;
  const pts = WING.map(proj);
  // sheen runs from the leading edge (wrist) to the trailing edge
  const lead = pts[2];
  const trail = pts[12];
  const g = ctx.createLinearGradient(lead[0], lead[1], trail[0], trail[1]);
  g.addColorStop(0, near ? "#2a0810" : "#24070d");
  g.addColorStop(0.45, near ? "#12030a" : "#160409");
  g.addColorStop(1, "#070102");

  // primaries first, so the covert area overlaps their roots
  ctx.fillStyle = near ? "#0b0204" : "#120307";
  ctx.beginPath();
  for (const [b, t, w] of PRIMARIES) blade(ctx, proj(b), proj(t), w);
  ctx.fill();
  if (detail) {
    ctx.strokeStyle = "rgba(255, 70, 90, 0.2)";
    ctx.lineWidth = 0.008;
    ctx.beginPath();
    for (const [b, t] of PRIMARIES) {
      const pb = proj(b);
      const pt = proj(t);
      ctx.moveTo(pb[0], pb[1]);
      ctx.lineTo(lerp(pb[0], pt[0], 0.92), lerp(pb[1], pt[1], 0.92));
    }
    ctx.stroke();
  }

  ctx.fillStyle = g;
  ctx.beginPath();
  smoothPath(ctx, pts, WING_SHARP);
  ctx.fill();

  if (detail) {
    // covert line: where the small feathers end and the flight feathers begin
    const c0 = proj([-0.1, 0.06]);
    const c1 = proj([-0.15, 0.4]);
    const c2 = proj([-0.12, 0.8]);
    ctx.strokeStyle = "rgba(255, 70, 90, 0.12)";
    ctx.lineWidth = 0.01;
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]);
    ctx.stroke();
  }
}

export function drawCrow(ctx: CanvasRenderingContext2D, c: Crow) {
  const facing = c.vx >= 0 ? 1 : -1;
  const pitch = clamp(Math.atan2(c.vy, Math.abs(c.vx) + 1e-3), -0.55, 0.55);
  const p = pose(c);
  const detail = c.size > 30;

  ctx.save();
  ctx.globalAlpha = c.alpha;
  ctx.translate(c.x, c.y);
  ctx.scale(facing * c.size, c.size);
  ctx.rotate(pitch);

  drawWing(ctx, p, -1, false);

  // tail: six feathers fanning from the rump
  ctx.fillStyle = "#0a0204";
  ctx.beginPath();
  for (const [x, z] of TAIL_TIPS) {
    blade(ctx, [-0.3, p.bob + z * 0.1], [x + z * YAW, z * SIN_E + p.bob], 0.05);
  }
  ctx.fill();

  // body, with a crimson sheen along the back
  const bg = ctx.createLinearGradient(0, -0.11 + p.bob, 0, 0.12 + p.bob);
  bg.addColorStop(0, "#2a0710");
  bg.addColorStop(0.35, "#0d0205");
  bg.addColorStop(1, "#050102");
  ctx.fillStyle = bg;
  ctx.beginPath();
  smoothPath(
    ctx,
    BODY.map(([x, y]) => [x, y + p.bob] as Pt),
  );
  ctx.fill();

  drawWing(ctx, p, 1, detail);

  // a Sharingan-red eye
  ctx.fillStyle = "#ff2a40";
  ctx.beginPath();
  ctx.arc(EYE[0], EYE[1] + p.bob, Math.max(0.017, 1.1 / c.size), 0, Math.PI * 2);
  ctx.fill();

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
    const lead = lerp(24, 54, depth) * this.unit();
    const x0 = inView ? rand(0.15, 0.6) * this.w : dir > 0 ? -lead * 1.6 : this.w + lead * 1.6;
    for (let i = 0; i < n; i++) {
      const d = clamp(depth + rand(-0.18, 0.12), 0, 1);
      const size = lerp(24, 54, d) * this.unit();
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
        grow: rand(70, 150) * unit,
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
    for (const c of live) drawCrow(ctx, c);
    for (const f of this.feathers) drawFeather(ctx, f);
  }
}

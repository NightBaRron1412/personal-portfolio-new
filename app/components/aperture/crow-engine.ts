/**
 * Procedural crows on a 2D canvas.
 *
 * Each bird is a small rig: a body (heavy beak, round head, fan tail) and two
 * articulated wings. A wing is a planform (leading edge, five fingered primaries,
 * secondaries) split at the wrist: the arm rotates at the shoulder and the hand
 * rotates again at the wrist with a phase lag, so the tips whip and fold on the
 * upstroke like a real wingbeat. The rig is seen from below and to the side, so
 * the far wing reads behind the body and the near wing sweeps toward the viewer.
 *
 * Flight alternates flapping and gliding, with a wandering climb and dive, and the
 * body pitches with its velocity. Birds are filled near-black; the canvas carries a
 * crimson drop-shadow in CSS, which rims the whole silhouette in one pass.
 */

type Pt = readonly [number, number];

/** Wing planform: [forward x, span s], shoulder at s=0, tip near s=1. Broad crow wing, five fingers. */
const WING: Pt[] = [
  [0.14, 0.03],
  [0.22, 0.3],
  [0.26, 0.6],
  [0.16, 0.8],
  [0.04, 1.0],
  [-0.03, 1.18],
  [-0.06, 1.36],
  [-0.12, 1.12],
  [-0.16, 1.33],
  [-0.21, 1.08],
  [-0.26, 1.27],
  [-0.3, 1.02],
  [-0.35, 1.18],
  [-0.38, 0.95],
  [-0.43, 1.06],
  [-0.46, 0.88],
  [-0.43, 0.8],
  [-0.47, 0.72],
  [-0.43, 0.64],
  [-0.46, 0.56],
  [-0.41, 0.48],
  [-0.42, 0.4],
  [-0.37, 0.3],
  [-0.32, 0.16],
  [-0.21, 0.03],
];
const WRIST = 0.6;
/** Finger tips and the notches between them are drawn sharp, the rest smooth. */
const SHARP = new Set([6, 7, 8, 9, 10, 11, 12, 13, 14]);
/** Indices in WING of the wrist and of the five finger tips (primary shafts). */
const WRIST_I = 2;
const FINGER_TIPS = [6, 8, 10, 12, 14];

/** Body silhouette, canvas y down: heavy beak, round head, deep chest, short rump. */
const BODY: Pt[] = [
  [0.66, 0.025],
  [0.52, -0.045],
  [0.45, -0.085],
  [0.38, -0.105],
  [0.3, -0.098],
  [0.16, -0.11],
  [-0.08, -0.095],
  [-0.28, -0.055],
  [-0.4, -0.03],
  [-0.4, 0.045],
  [-0.26, 0.085],
  [0.0, 0.12],
  [0.2, 0.105],
  [0.33, 0.065],
  [0.44, 0.04],
  [0.53, 0.04],
];
/** Tail fan in the body plane, [x, sideways z]: rounded crow fan. */
const TAIL: Pt[] = [
  [-0.34, -0.055],
  [-0.62, -0.15],
  [-0.69, -0.085],
  [-0.715, 0],
  [-0.69, 0.085],
  [-0.62, 0.15],
  [-0.34, 0.055],
];
const EYE: Pt = [0.4, -0.05];

/**
 * Camera looks up at the bird from below and to the side (elevation ~30°), the
 * way you see crows overhead: the span axis z shows on screen, so the wings
 * spread, fold and sweep through depth as they beat.
 */
const SIN_E = Math.sin(0.5);
const COS_E = Math.cos(0.5);
const YAW = 0.12;

export type Crow = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Pixels per body unit (body is about 1.4 units long, wingspan about 2.8). */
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
  /** Ambient birds wait offscreen before re-entering. */
  wait?: number;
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

/** Project one wing for the current pose. side: +1 near (toward the camera), -1 far. */
function wingPoints(arm: number, hand: number, fold: number, side: number, lift: number): Pt[] {
  const ca = Math.cos(arm);
  const sa = Math.sin(arm);
  const ch = Math.cos(arm + hand);
  const sh = Math.sin(arm + hand);
  return WING.map(([x, s]): Pt => {
    let up: number;
    let span: number;
    if (s <= WRIST) {
      up = s * sa;
      span = s * ca;
    } else {
      const d = (s - WRIST) * fold;
      up = WRIST * sa + d * sh;
      span = WRIST * ca + d * ch;
    }
    const z = (span + 0.07) * side;
    // the hand sweeps back as it folds on the upstroke
    const sweep = s > WRIST ? (1 - fold) * (s - WRIST) * 1.1 : 0;
    return [x - sweep + z * YAW, -up * COS_E + z * SIN_E + lift];
  });
}

function pose(c: Crow) {
  const p = c.phase;
  // flapping: big shoulder stroke, lagging wrist, hand folds on the upstroke
  const fArm = 0.18 + 0.9 * Math.sin(p);
  const fHand = -0.15 + 0.5 * Math.sin(p - 1.1);
  const fFold = 1 - 0.3 * Math.max(0, Math.cos(p));
  const fBob = -0.045 * Math.cos(p);
  // gliding: wings held in a shallow dihedral, tips slightly lowered
  const g = c.glide;
  return {
    arm: lerp(fArm, 0.16, g),
    hand: lerp(fHand, -0.14, g),
    fold: lerp(fFold, 0.97, g),
    bob: lerp(fBob, 0, g),
  };
}

export function drawCrow(ctx: CanvasRenderingContext2D, c: Crow) {
  const facing = c.vx >= 0 ? 1 : -1;
  const pitch = clamp(Math.atan2(c.vy, Math.abs(c.vx) + 1e-3), -0.55, 0.55);
  const { arm, hand, fold, bob } = pose(c);

  ctx.save();
  ctx.globalAlpha = c.alpha;
  ctx.translate(c.x, c.y);
  ctx.scale(facing * c.size, c.size);
  ctx.rotate(pitch);

  // far wing, behind the body
  ctx.fillStyle = "#170408";
  ctx.beginPath();
  smoothPath(ctx, wingPoints(arm, hand, fold, -1, bob), SHARP);
  ctx.fill();

  // tail fan and body
  ctx.fillStyle = "#080103";
  ctx.beginPath();
  smoothPath(
    ctx,
    TAIL.map(([x, z]) => [x + z * YAW, z * SIN_E + bob] as Pt),
  );
  ctx.fill();
  ctx.fillStyle = "#070102";
  ctx.beginPath();
  smoothPath(
    ctx,
    BODY.map(([x, y]) => [x, y + bob] as Pt),
  );
  ctx.fill();

  // near wing, in front
  const near = wingPoints(arm, hand, fold, 1, bob);
  ctx.fillStyle = "#0c0204";
  ctx.beginPath();
  smoothPath(ctx, near, SHARP);
  ctx.fill();

  // primary shafts: faint crimson lines so the feathers read up close
  if (c.size > 34) {
    const [wx, wy] = near[WRIST_I];
    ctx.strokeStyle = "rgba(255, 70, 90, 0.16)";
    ctx.lineWidth = 1 / c.size;
    ctx.beginPath();
    for (const i of FINGER_TIPS) {
      ctx.moveTo(wx, wy);
      ctx.lineTo(lerp(wx, near[i][0], 0.94), lerp(wy, near[i][1], 0.94));
    }
    ctx.stroke();
  }

  // a Sharingan-red eye
  ctx.fillStyle = "#ff2a40";
  ctx.beginPath();
  ctx.arc(EYE[0], EYE[1] + bob, Math.max(0.017, 1.1 / c.size), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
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
  // keep flapping until the wings come level, so glides start mid-stroke cleanly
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

/** Ambient sky: a few crows crossing the upper part of the frame at varied depths. */
export class CrowSky {
  private crows: Crow[] = [];
  private w = 0;
  private h = 0;
  private t = 0;
  private count = 5;

  resize(w: number, h: number) {
    const first = this.w === 0;
    this.w = w;
    this.h = h;
    if (first) {
      this.count = w < 640 ? 3 : 5;
      this.crows = Array.from({ length: this.count }, (_, i) => this.spawn(i, true));
    }
  }

  private unit() {
    return clamp(this.w / 1400, 0.6, 1.15);
  }

  private spawn(i: number, scatter: boolean): Crow {
    const depth = (i + Math.random() * 0.8) / this.count;
    const dir = Math.random() < 0.6 ? 1 : -1;
    const size = lerp(22, 52, depth) * this.unit();
    const x = scatter ? rand(0.05, 0.95) * this.w : dir > 0 ? -size * 1.5 : this.w + size * 1.5;
    return {
      x,
      y: rand(0.08, 0.42) * this.h,
      vx: dir,
      vy: 0,
      size,
      depth,
      alpha: lerp(0.9, 1, depth),
      phase: rand(0, Math.PI * 2),
      hz: rand(2.4, 3.2),
      glide: 0,
      gliding: Math.random() < 0.3,
      modeLeft: rand(0.4, 2.2),
      seed: rand(0, 100),
      age: 0,
      wait: scatter ? 0 : rand(0.5, 5),
    };
  }

  step(dt: number) {
    this.t += dt;
    this.crows.forEach((c, i) => {
      if (c.wait && c.wait > 0) {
        c.wait -= dt;
        return;
      }
      stepCrow(c, dt, this.t, lerp(48, 105, c.depth) * this.unit());
      // keep them in the sky band
      if (c.y < this.h * 0.04) c.vy = Math.abs(c.vy) * 0.5;
      if (c.y > this.h * 0.5) c.vy = -Math.abs(c.vy) * 0.5;
      const margin = c.size * 2;
      if (c.x < -margin - 1 || c.x > this.w + margin + 1) this.crows[i] = this.spawn(i, false);
    });
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.clearRect(0, 0, this.w, this.h);
    const live = this.crows.filter((c) => !c.wait || c.wait <= 0).sort((a, b) => a.depth - b.depth);
    for (const c of live) drawCrow(ctx, c);
  }
}

/** A murder of crows scattering out of a point and flying past the viewer. */
export class CrowBurst {
  private crows: Crow[] = [];
  private w = 0;
  private h = 0;

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
  }

  get active() {
    return this.crows.length > 0;
  }

  burst(fx: number, fy: number, count: number) {
    const ox = fx * this.w;
    const oy = fy * this.h;
    const unit = clamp(this.w / 1400, 0.6, 1.2);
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
        life: rand(1.2, 1.8),
        grow: rand(70, 150) * unit,
      };
    });
  }

  step(dt: number) {
    for (const c of this.crows) {
      c.age += dt;
      if (c.age < 0) continue;
      const k = c.age / (c.life ?? 1);
      // accelerate outward and swell toward the viewer
      c.vx *= 1 + dt * 0.9;
      c.vy = c.vy * (1 + dt * 0.9) - dt * 40;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.phase += dt * Math.PI * 2 * c.hz;
      c.size = lerp(c.size, c.grow ?? 80, Math.min(1, dt * 1.6));
      c.alpha = k < 0.15 ? k / 0.15 : k > 0.75 ? Math.max(0, 1 - (k - 0.75) / 0.25) : 1;
    }
    this.crows = this.crows.filter((c) => c.age < (c.life ?? 1));
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.clearRect(0, 0, this.w, this.h);
    const live = this.crows.filter((c) => c.age >= 0).sort((a, b) => a.size - b.size);
    for (const c of live) drawCrow(ctx, c);
  }
}

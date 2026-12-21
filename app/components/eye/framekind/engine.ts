/*
 * WebGL2 ASCII eye engine, ported from "ascii-naruto-dojutsu" (wallpaper.html)
 * by Framekind Labs: https://github.com/deathaunter95/ascii-naruto-dojutsu
 *
 * MIT License. Copyright (c) 2026 Framekind Labs. Full notice in ./LICENSE.
 *
 * Port notes (behavior is kept as in the original):
 * - Wrapped in a class so React can mount, pause, and dispose it.
 * - Sizes to the canvas element instead of the window, and maps the pointer
 *   relative to the canvas, so the eye can live inside a page section.
 * - Keyboard handling moved out to the host page; the actions are methods.
 * - Adds pause/resume, a single still frame for reduced motion, and
 *   WebGL context-loss cleanup. The Lively Wallpaper hooks are dropped.
 * - Adds an optional eye `sequence` for click/next/prev, and an adaptive
 *   render scale that steps down on devices that cannot hold ~30 fps.
 */
import { ASCII_FS, BLOOM_EXTRACT_FS, BLUR_FS, COMP_FS, QUAD_VS, SCENE_FS } from "./shaders";

/** Radius of the clickable iris, as a share of the canvas's shorter side. */
export const IRIS_HIT = 0.16;

export const EYE_NAMES = [
  "1-Tomoe",
  "2-Tomoe",
  "3-Tomoe",
  "Mangekyō · Itachi",
  "Mangekyō · Obito & Kakashi",
  "Eternal Mangekyō · Sasuke",
  "Eternal Mangekyō · Madara",
  "Byakugan",
  "Tenseigan",
  "Toad Sage Mode",
  "Kurama Mode",
  "Six Paths Sage + Kurama",
  "Rinnegan",
  "Rinne Sharingan",
] as const;
export const EYE_COUNT = EYE_NAMES.length;

export type EyeEngineOptions = {
  /** Start cycling through all eyes (true) or hold one eye (false). */
  cycle?: boolean;
  /** Eye to start on, 0 to 13. */
  eye?: number;
  clickEvolves?: boolean;
  cursorTracking?: boolean;
  spinSpeed?: number;
  /** CSS font-family for the glyph atlas. */
  fontFamily?: string;
  /** Eyes that click/next/prev step through, in order. Defaults to all 14. */
  sequence?: number[];
  /** Lower the render resolution when frames are slow. Default true. */
  adaptiveQuality?: boolean;
  /** Called when the visible eye or the cycle/hold mode changes. */
  onEyeChange?: (eye: number, cycling: boolean) => void;
};

type Vec3 = [number, number, number];
type Shock = { age: number; str: number; tint: Vec3 };
type State = {
  t: number;
  blink: number;
  yaw: number;
  pitch: number;
  squint: number;
  eyeMode: number;
  tomoeCount: number;
  rot: number;
  wake: number;
  mangekyo: number;
  tearProg: number;
  crossExt: number;
  byakuganSpread: number;
  byakuganPulse: number;
  glitch: number;
  bloomPulse: number;
  activeShocks: Shock[];
  darkTint: Vec3;
  auraTint: Vec3;
};
type FBO = { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number };

const CELL_BASE_W = 8.0;
const CELL_BASE_H = 1920 / 135;
const LOOP_DUR = 32.0;
const DENSITY_GLYPHS = [" ", ".", ":", ";", "i", "+", "=", "c", "x", "o", "X", "0", "8", "%", "@"];
const EDGE_GLYPHS = ["-", "/", "|", "\\"];
const ALL_GLYPHS = DENSITY_GLYPHS.concat(EDGE_GLYPHS);

/** Smallest glyph cell in buffer pixels: under this the strokes vanish. */
const MIN_CELL = 3;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeInOutCubic = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInQuad = (x: number) => {
  const t = clamp01(x);
  return t * t;
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const INT_N = 19200;
const INT_DT = LOOP_DUR / INT_N;

function omegaDegPerSec(t: number) {
  let w = 135.0;
  if (t >= 3.85 && t < 4.85) {
    const u = t - 3.85;
    w =
      u < 0.45
        ? mix(130.0, 540.0, easeInOutCubic(u / 0.45))
        : mix(540.0, 165.0, easeInOutCubic((u - 0.45) / 0.55));
  } else if (t >= 4.85 && t < 6.15) {
    w = mix(165.0, 140.0, easeInOutCubic((t - 4.85) / 1.3));
  } else if (t >= 6.15 && t < 7.15) {
    const u = t - 6.15;
    w =
      u < 0.45
        ? mix(140.0, 540.0, easeInOutCubic(u / 0.45))
        : mix(540.0, 175.0, easeInOutCubic((u - 0.45) / 0.55));
  } else if (t >= 7.15 && t < 8.55) {
    w = mix(175.0, 150.0, easeInOutCubic((t - 7.15) / 1.4));
  } else if (t >= 8.55 && t < 9.55) {
    const u = t - 8.55;
    w =
      u < 0.38
        ? mix(150.0, 560.0, easeInOutCubic(u / 0.38))
        : mix(560.0, 160.0, easeInOutCubic((u - 0.38) / 0.62));
  } else if (t >= 9.55 && t < 16.45) {
    w = 140.0;
  } else if (t >= 16.45 && t < 18.95) {
    w = 110.0;
  } else if (t >= 21.55 && t < 24.05) {
    w = 95.0;
  } else if (t >= 31.15) {
    w = mix(175.0, 135.0, easeInOutCubic((t - 31.15) / 0.85));
  }
  return w;
}

let THETA_TABLE: Float64Array | null = null;
function thetaTable() {
  if (THETA_TABLE) return THETA_TABLE;
  const table = new Float64Array(INT_N + 1);
  let acc = 0.0;
  for (let i = 1; i <= INT_N; i++) {
    const t0 = (i - 1) * INT_DT;
    const t1 = i * INT_DT;
    acc += 0.5 * (omegaDegPerSec(t0) + omegaDegPerSec(t1)) * DEG * INT_DT;
    table[i] = acc;
  }
  const turns = 4 * Math.round(acc / (4 * TAU));
  const scale = (turns * TAU) / acc;
  for (let i = 0; i <= INT_N; i++) table[i] *= scale;
  THETA_TABLE = table;
  return table;
}

function getTheta(t: number) {
  const table = thetaTable();
  const f = (t / LOOP_DUR) * INT_N;
  const i0 = Math.min(INT_N - 1, Math.max(0, Math.floor(f)));
  return mix(table[i0], table[i0 + 1], f - i0);
}

function blinkEnv(t: number, center: number) {
  if (t < center - 0.095 || t > center + 0.155) return 0.0;
  if (t < center - 0.015) return easeInQuad((t - (center - 0.095)) / 0.08);
  if (t <= center + 0.015) return 1.0;
  return 1.0 - easeOutCubic((t - (center + 0.015)) / 0.14);
}

function saccadePulse(
  t: number,
  tStart: number,
  tHoldEnd: number,
  tReturnEnd: number,
  targetVal: number
) {
  if (t <= tStart || t >= tReturnEnd) return 0.0;
  if (t < tStart + 0.24) return targetVal * (1.0 - Math.pow(1.0 - (t - tStart) / 0.24, 3.5));
  if (t <= tHoldEnd) return targetVal;
  return targetVal * (1.0 - easeInOutCubic((t - tHoldEnd) / (tReturnEnd - tHoldEnd)));
}

const BLINK_CENTERS = [1.55, 11.25, 13.75, 16.45, 18.95, 21.55, 24.05, 26.55, 29.25, 31.15];
const EYE_SEGMENTS = [
  { t0: 1.55, dot: 0 },
  { t0: 3.85, dot: 1 },
  { t0: 6.15, dot: 2 },
  { t0: 8.55, dot: 3 },
  { t0: 11.25, dot: 4 },
  { t0: 13.75, dot: 5 },
  { t0: 16.45, dot: 6 },
  { t0: 18.95, dot: 7 },
  { t0: 21.55, dot: 8 },
  { t0: 24.05, dot: 9 },
  { t0: 26.55, dot: 10 },
  { t0: 27.4, dot: 11 },
  { t0: 29.25, dot: 12 },
  { t0: 31.15, dot: 13 },
];

function themeForEyeMode(eyeMode: number): { darkTint: Vec3; auraTint: Vec3 } {
  let darkTint: Vec3 = [0.11, 0.015, 0.025];
  let auraTint: Vec3 = [1.0, 0.08, 0.14];
  if (eyeMode === 4) {
    darkTint = [0.1, 0.09, 0.14];
    auraTint = [0.75, 0.7, 0.92];
  } else if (eyeMode === 5) {
    darkTint = [0.02, 0.09, 0.14];
    auraTint = [0.2, 0.76, 1.0];
  } else if (eyeMode === 6 || eyeMode === 7) {
    darkTint = [0.13, 0.07, 0.01];
    auraTint = [1.0, 0.6, 0.06];
  } else if (eyeMode === 8) {
    darkTint = [0.08, 0.05, 0.14];
    auraTint = [0.68, 0.45, 0.96];
  }
  return { darkTint, auraTint };
}

function glitchBurst(t: number, tPeak: number, decay: number, amp: number) {
  const t0 = tPeak - 0.05;
  const t1 = tPeak + decay;
  if (t <= t0 || t >= t1) return 0.0;
  const env = t < tPeak ? easeOutCubic((t - t0) / 0.05) : Math.pow(1.0 - (t - tPeak) / decay, 1.6);
  const step60 = Math.floor(t * 60.0);
  const h = Math.abs(Math.sin((step60 + 1.0) * 127.1 + tPeak * 311.7) * 43758.5453) % 1;
  return amp * env * (0.65 + 0.35 * h);
}

const SHOCK_TRIGGERS: { t0: number; tint: Vec3 }[] = [
  { t0: 1.56, tint: [1.0, 0.14, 0.22] },
  { t0: 3.85, tint: [1.0, 0.14, 0.22] },
  { t0: 6.15, tint: [1.0, 0.14, 0.22] },
  { t0: 8.65, tint: [1.0, 0.12, 0.2] },
  { t0: 11.26, tint: [1.0, 0.14, 0.22] },
  { t0: 13.76, tint: [1.0, 0.14, 0.22] },
  { t0: 16.46, tint: [1.0, 0.14, 0.22] },
  { t0: 19.26, tint: [0.86, 0.78, 1.0] },
  { t0: 21.56, tint: [0.22, 0.78, 1.0] },
  { t0: 24.06, tint: [0.98, 0.65, 0.08] },
  { t0: 27.4, tint: [1.0, 0.78, 0.18] },
  { t0: 29.26, tint: [0.74, 0.52, 0.98] },
  { t0: 31.16, tint: [1.0, 0.14, 0.22] },
];

function computeState(rawT: number): State {
  const t = ((rawT % LOOP_DUR) + LOOP_DUR) % LOOP_DUR;

  let blink = 0.0;
  for (const bc of BLINK_CENTERS) blink = Math.max(blink, blinkEnv(t, bc));

  let yaw = 0.0,
    pitch = 0.0;
  yaw += saccadePulse(t, 1.95, 3.05, 3.45, -0.36);
  pitch += saccadePulse(t, 1.95, 3.05, 3.45, 0.04);
  yaw += saccadePulse(t, 6.65, 7.05, 7.35, 0.26);
  pitch += saccadePulse(t, 6.65, 7.05, 7.35, 0.03);
  yaw += saccadePulse(t, 19.35, 20.45, 20.95, -0.26);
  pitch += saccadePulse(t, 24.45, 25.55, 26.0, 0.08);
  pitch += 0.006 * Math.sin((t / LOOP_DUR) * TAU * 8.0);

  const squint = smoothstep(7.35, 7.55, t) * (1.0 - smoothstep(7.95, 8.2, t));

  let eyeMode = 9,
    tomoeCount = 3.0,
    mangekyo = 0.0,
    wake = 0.0;
  let tearProg = 0.0,
    crossExt = 0.0,
    byakuganSpread = 0.0,
    byakuganPulse = 0.0;

  if (t < 1.55) {
    eyeMode = 9;
  } else if (t < 11.25) {
    eyeMode = 0;
    if (t < 3.85) tomoeCount = 1.0;
    else if (t < 6.15) {
      const u = t - 3.85;
      tomoeCount = 1.0 + easeInOutCubic((u - 0.25) / 0.55);
      wake = Math.sin(Math.PI * clamp01((u - 0.08) / 0.72));
    } else if (t < 8.55) {
      const u = t - 6.15;
      tomoeCount = 2.0 + easeInOutCubic((u - 0.25) / 0.55);
      wake = Math.sin(Math.PI * clamp01((u - 0.08) / 0.72));
    } else {
      tomoeCount = 3.0;
      mangekyo = easeInOutCubic((t - 8.55) / 0.7);
      if (t >= 9.35) tearProg = clamp01((t - 9.35) / 1.85);
    }
  } else if (t < 13.75) eyeMode = 1;
  else if (t < 16.45) eyeMode = 2;
  else if (t < 18.95) eyeMode = 3;
  else if (t < 21.55) {
    eyeMode = 4;
    if (t >= 19.22) byakuganSpread = easeOutCubic((t - 19.22) / 0.68);
    if (t >= 19.9) byakuganPulse = smoothstep(19.9, 20.15, t);
  } else if (t < 24.05) eyeMode = 5;
  else if (t < 26.55) eyeMode = 6;
  else if (t < 29.25) {
    eyeMode = 7;
    if (t >= 27.4) crossExt = easeOutCubic((t - 27.4) / 0.42);
  } else if (t < 31.15) eyeMode = 8;
  else eyeMode = 9;

  const rot = getTheta(t);

  const activeShocks: Shock[] = [];
  for (const s of SHOCK_TRIGGERS) {
    const age = t - s.t0;
    if (age >= 0.0 && age < 0.75) activeShocks.push({ age, str: 1.0, tint: s.tint });
  }
  while (activeShocks.length < 2) activeShocks.push({ age: -1.0, str: 0.0, tint: [1, 0.14, 0.22] });

  const { darkTint, auraTint } = themeForEyeMode(eyeMode);
  const bloomPulse = 0.22 + 0.12 * Math.sin((t / LOOP_DUR) * TAU * 8.0) + mangekyo * 0.25;

  const glitch = Math.max(
    glitchBurst(t, 1.56, 0.14, 0.55),
    glitchBurst(t, 4.12, 0.2, 0.72),
    glitchBurst(t, 6.42, 0.2, 0.72),
    glitchBurst(t, 8.62, 0.28, 1.0),
    glitchBurst(t, 11.27, 0.16, 0.78),
    glitchBurst(t, 13.77, 0.16, 0.78),
    glitchBurst(t, 16.47, 0.16, 0.78),
    glitchBurst(t, 19.26, 0.18, 0.68),
    glitchBurst(t, 21.57, 0.15, 0.62),
    glitchBurst(t, 24.07, 0.15, 0.62),
    glitchBurst(t, 26.57, 0.15, 0.62),
    glitchBurst(t, 27.42, 0.22, 0.88),
    glitchBurst(t, 29.27, 0.16, 0.72),
    glitchBurst(t, 31.17, 0.3, 0.95)
  );

  return {
    t,
    blink,
    yaw,
    pitch,
    squint,
    eyeMode,
    tomoeCount,
    rot,
    wake,
    mangekyo,
    tearProg,
    crossExt,
    byakuganSpread,
    byakuganPulse,
    glitch,
    bloomPulse,
    activeShocks,
    darkTint,
    auraTint,
  };
}

function computeHoldState(
  dotIdx: number,
  elapsed: number,
  rotAngle: number,
  liveTime: number
): State {
  let eyeMode = 9,
    tomoeCount = 3.0,
    mangekyo = 0.0,
    wake = 0.0;
  let tearProg = 0.0,
    crossExt = 0.0,
    byakuganSpread = 0.0,
    byakuganPulse = 0.0;

  if (dotIdx === 0) {
    eyeMode = 0;
    tomoeCount = 1.0;
  } else if (dotIdx === 1) {
    eyeMode = 0;
    tomoeCount = 1.0 + easeInOutCubic(clamp01((elapsed - 0.12) / 0.52));
    wake = Math.sin(Math.PI * clamp01(elapsed / 0.72));
  } else if (dotIdx === 2) {
    eyeMode = 0;
    tomoeCount = 2.0 + easeInOutCubic(clamp01((elapsed - 0.12) / 0.52));
    wake = Math.sin(Math.PI * clamp01(elapsed / 0.72));
  } else if (dotIdx === 3) {
    eyeMode = 0;
    tomoeCount = 3.0;
    mangekyo = easeInOutCubic(clamp01(elapsed / 0.65));
    tearProg = clamp01((elapsed - 0.6) / 1.75);
  } else if (dotIdx === 4) eyeMode = 1;
  else if (dotIdx === 5) eyeMode = 2;
  else if (dotIdx === 6) eyeMode = 3;
  else if (dotIdx === 7) {
    eyeMode = 4;
    byakuganSpread = easeOutCubic(clamp01((elapsed - 0.14) / 0.68));
    byakuganPulse = smoothstep(0.82, 1.08, elapsed);
  } else if (dotIdx === 8) eyeMode = 5;
  else if (dotIdx === 9) eyeMode = 6;
  else if (dotIdx === 10) {
    eyeMode = 7;
    crossExt = 0.0;
  } else if (dotIdx === 11) {
    eyeMode = 7;
    crossExt = easeOutCubic(clamp01((elapsed - 0.12) / 0.42));
  } else if (dotIdx === 12) eyeMode = 8;
  else eyeMode = 9;

  const { darkTint, auraTint } = themeForEyeMode(eyeMode);
  const bloomPulse = 0.22 + 0.12 * Math.sin(liveTime * 1.57) + mangekyo * 0.25;

  return {
    t: liveTime,
    blink: 0.0,
    yaw: 0.0,
    pitch: 0.006 * Math.sin(liveTime * 1.57),
    squint: 0.0,
    eyeMode,
    tomoeCount,
    rot: rotAngle,
    wake,
    mangekyo,
    tearProg,
    crossExt,
    byakuganSpread,
    byakuganPulse,
    glitch: 0.0,
    bloomPulse,
    activeShocks: [
      { age: -1.0, str: 0.0, tint: auraTint },
      { age: -1.0, str: 0.0, tint: auraTint },
    ],
    darkTint,
    auraTint,
  };
}

function auraTintForDot(dotIdx: number) {
  const modeMap = [0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 7, 8, 9];
  return themeForEyeMode(modeMap[dotIdx]).auraTint;
}

function interactiveBlinkEnv(age: number) {
  if (age < 0 || age > 0.21) return 0.0;
  if (age < 0.055) return easeInQuad(age / 0.055);
  if (age <= 0.08) return 1.0;
  return 1.0 - easeOutCubic((age - 0.08) / 0.13);
}

type Uniforms = Record<string, WebGLUniformLocation | null>;

export class FramekindEyeEngine {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private opts: Required<Omit<EyeEngineOptions, "onEyeChange">> &
    Pick<EyeEngineOptions, "onEyeChange">;
  private renderScale = 1;
  private maxDimension = 2160;
  private stalledFrames = 0;
  private smoothFrames = 0;
  private stalled = false;
  private recovered = false;
  private pendingFrame: WebGLSync | null = null;
  private slowFrames = 0;
  private sampledFrames = 0;

  private W = 1920;
  private H = 1080;
  private GRID_COLS = 240;
  private GRID_ROWS = 76;

  private vao: WebGLVertexArrayObject;
  private quadBuf: WebGLBuffer;
  private atlasTex: WebGLTexture | null = null;
  private progScene: WebGLProgram;
  private progAscii: WebGLProgram;
  private progExtract: WebGLProgram;
  private progBlur: WebGLProgram;
  private progComp: WebGLProgram;
  private uScene: Uniforms;
  private uAscii: Uniforms;
  private uExtract: Uniforms;
  private uBlur: Uniforms;
  private uComp: Uniforms;
  private hasColorFloat: boolean;
  private fboScene: FBO | null = null;
  private fboAscii: FBO | null = null;
  private fboBloomA: FBO | null = null;
  private fboBloomB: FBO | null = null;

  private isAuto = true;
  private autoT = 0.0;
  private holdDot = 3;
  private holdElapsed = 0.0;
  private holdRot = 0.0;
  private liveTime = 0.0;
  private autoRotAccum = 0.0;
  private lastAutoTheta = 0.0;

  private soundOn = false;
  private audioCtx: AudioContext | null = null;

  private pointerTargetYaw = 0.0;
  private pointerTargetPitch = 0.0;
  private pointerYaw = 0.0;
  private pointerPitch = 0.0;
  private pointerBlend = 0.0;
  private pointerTargetSquint = 0.0;
  private pointerSquint = 0.0;
  private lastPointerMs = -1e9;
  private isPointerDown = false;
  private downX = 0;
  private downY = 0;

  private fxBlinkAge = -1.0;
  private pendingSwap: { dot: number; pause: boolean } | null = null;
  private fxGlitchAge = -1.0;
  private fxGlitchAmp = 0.0;
  private fxShock: { age: number; tint: Vec3 } | null = null;

  private raf = 0;
  private lastRafMs = 0;
  private running = false;
  private disposed = false;
  private lastReportedEye = -1;
  private lastReportedAuto: boolean | null = null;
  private cleanup: (() => void)[] = [];
  // the dive: zoom into the pupil, and a texture (the blood moon) that forms in its dark
  private zoom = 1;
  private moonMix = 0;
  private moonSize = 0.9;
  private moonTex: WebGLTexture | null = null;

  /** Throws if WebGL2 is not available. */
  constructor(canvas: HTMLCanvasElement, options: EyeEngineOptions = {}) {
    this.canvas = canvas;
    this.opts = {
      cycle: options.cycle ?? true,
      eye: clamp(Math.floor(options.eye ?? 3), 0, EYE_COUNT - 1),
      clickEvolves: options.clickEvolves ?? true,
      cursorTracking: options.cursorTracking ?? true,
      spinSpeed: clamp(options.spinSpeed ?? 1.0, 0.2, 2.5),
      fontFamily:
        options.fontFamily ??
        '"JetBrains Mono", "Cascadia Mono", "Consolas", "Courier New", monospace',
      sequence: options.sequence?.length
        ? options.sequence.map((i) => clamp(Math.floor(i), 0, EYE_COUNT - 1))
        : Array.from({ length: EYE_COUNT }, (_, i) => i),
      adaptiveQuality: options.adaptiveQuality ?? true,
      onEyeChange: options.onEyeChange,
    };
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    // Software rasterizers can queue seconds of work before the adaptive
    // scaler gets its first timing sample. Bound every pass from frame one.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (info && /swiftshader|llvmpipe|softpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) {
      this.maxDimension = 384;
    } else if (this.opts.adaptiveQuality && Math.max(canvas.clientWidth, canvas.clientHeight) > 1200) {
      // The hero extends beyond the viewport. Start large moving surfaces
      // conservatively until the driver has presented several timely frames.
      this.maxDimension = 640;
    }

    this.hasColorFloat = Boolean(gl.getExtension("EXT_color_buffer_float"));
    gl.getExtension("OES_texture_float_linear");

    this.quadBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.progScene = this.link(QUAD_VS, SCENE_FS);
    this.progAscii = this.link(QUAD_VS, ASCII_FS);
    this.progExtract = this.link(QUAD_VS, BLOOM_EXTRACT_FS);
    this.progBlur = this.link(QUAD_VS, BLUR_FS);
    this.progComp = this.link(QUAD_VS, COMP_FS);

    this.uScene = this.getUniforms(this.progScene, [
      "uRes",
      "uTime",
      "uGaze",
      "uBlink",
      "uSquint",
      "uEyeMode",
      "uTomoeCount",
      "uRot",
      "uWake",
      "uMangekyo",
      "uTearProg",
      "uCrossExt",
      "uByakuganSpread",
      "uByakuganPulse",
      "uBloomPulse",
      "uShockwaves[0]",
      "uShockwaves[1]",
      "uShockB[0]",
      "uShockB[1]",
      "uZoom",
      "uMoon",
      "uMoonP",
    ]);
    this.uAscii = this.getUniforms(this.progAscii, [
      "uScene",
      "uAtlas",
      "uRes",
      "uGrid",
      "uDarkTint",
      "uTime",
    ]);
    this.uExtract = this.getUniforms(this.progExtract, ["uAscii"]);
    this.uBlur = this.getUniforms(this.progBlur, ["uTex", "uDir"]);
    this.uComp = this.getUniforms(this.progComp, [
      "uAscii",
      "uBloom",
      "uRes",
      "uGrid",
      "uAuraTint",
      "uBloomGain",
      "uGlitch",
      "uTime",
    ]);

    // Same start as the original: cycle from t=0, or hold the chosen eye.
    this.isAuto = this.opts.cycle;
    this.holdDot = this.opts.eye;

    this.resize();
    this.atlasTex = this.buildGlyphAtlasTexture();
    this.bindEvents();
    this.renderStill();
  }

  // ---------- public API ----------

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.lastRafMs = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  get isRunning() {
    return this.running;
  }

  /** Draw one frame without advancing time (for reduced motion or while paused). */
  renderStill() {
    if (this.disposed || this.gl.isContextLost()) return;
    const st = this.isAuto
      ? computeState(this.autoT)
      : computeHoldState(this.holdDot, 1.2, this.holdRot, this.liveTime);
    if (this.isAuto) st.rot = this.autoRotAccum || st.rot;
    this.renderState(st);
    this.report();
  }

  /** Rebuild the glyph atlas, e.g. after the web font finishes loading. */
  rebuildAtlas(fontFamily?: string) {
    if (fontFamily) this.opts.fontFamily = fontFamily;
    if (this.atlasTex) this.gl.deleteTexture(this.atlasTex);
    this.atlasTex = this.buildGlyphAtlasTexture();
    if (!this.running) this.renderStill();
  }

  /** Blink, glitch, shockwave, then swap to the eye (the original's click/arrow behavior). */
  jumpToEye(dotIdx: number, pauseOnEye: boolean = !this.isAuto) {
    const safeDot = ((dotIdx % EYE_COUNT) + EYE_COUNT) % EYE_COUNT;
    const prevDot = this.currentEye();
    if (pauseOnEye) {
      if (this.isAuto) {
        this.holdDot = prevDot;
        this.holdElapsed = 1.2;
        this.holdRot = this.autoRotAccum;
      }
      this.isAuto = false;
    } else {
      this.isAuto = true;
    }
    this.fxBlinkAge = 0.0;
    this.fxGlitchAge = 0.0;
    this.fxGlitchAmp = 0.92;
    this.pendingSwap = { dot: safeDot, pause: pauseOnEye };
    this.playOcularSfx("evolve", safeDot);
    if (!this.running) {
      this.applyEyeSwap(safeDot, pauseOnEye);
      this.pendingSwap = null;
      this.fxBlinkAge = -1;
      this.fxGlitchAge = -1;
      this.fxShock = null;
      this.renderStill();
    }
  }

  next() {
    this.jumpToEye(this.stepInSequence(1));
  }

  prev() {
    this.jumpToEye(this.stepInSequence(-1));
  }

  /** The eye `delta` steps from the current one within `sequence`. */
  private stepInSequence(delta: number) {
    const seq = this.opts.sequence;
    const cur = this.currentEye();
    let i = seq.indexOf(cur);
    if (i < 0) {
      // Not in the sequence: go to the first entry after it (or before it, going back).
      if (delta > 0) {
        i = seq.findIndex((e) => e > cur) - 1;
        if (i < -1) i = -1;
      } else {
        i = seq.findIndex((e) => e >= cur);
        if (i < 0) i = 0;
      }
    }
    return seq[(((i + delta) % seq.length) + seq.length) % seq.length];
  }

  /** Space in the original: toggle between cycling all eyes and holding the current one. */
  toggleCycle() {
    if (this.isAuto) {
      this.holdDot = this.currentEye();
      this.isAuto = false;
      this.holdElapsed = 1.2;
      this.holdRot = this.autoRotAccum;
    } else {
      this.isAuto = true;
      this.autoT = EYE_SEGMENTS[this.holdDot].t0 + 0.35;
      this.lastAutoTheta = getTheta(this.autoT);
    }
    if (!this.running) this.renderStill();
    this.report();
  }

  /** R in the original: replay the current eye's awakening animation. */
  replay() {
    const dot = this.currentEye();
    this.fxShock = { age: 0.0, tint: auraTintForDot(dot) };
    if (this.isAuto) this.autoT = EYE_SEGMENTS[dot].t0 + 0.02;
    else this.holdElapsed = 0.0;
  }

  blink() {
    this.fxBlinkAge = 0.0;
  }

  glitch() {
    const dot = this.currentEye();
    this.fxGlitchAge = 0.0;
    this.fxGlitchAmp = 1.0;
    this.fxShock = { age: 0.0, tint: auraTintForDot(dot) };
    this.playOcularSfx("glitch", dot);
  }

  setSound(on: boolean) {
    this.soundOn = on;
    if (on) {
      this.ensureAudio();
      this.playOcularSfx("evolve", this.currentEye());
    }
  }

  /** Magnify the eye around its center (1 = normal). Glyphs keep their size. */
  setZoom(z: number) {
    this.zoom = Math.max(1, z);
  }

  /** Fade an image into the dark of the eye (the pupil once zoomed in). size is its radius in eye units. */
  setMoon(mix: number, size = this.moonSize) {
    this.moonMix = Math.min(1, Math.max(0, mix));
    this.moonSize = size;
  }

  /** Load the image that setMoon fades in. */
  loadMoon(url: string) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (this.disposed) return;
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.moonTex = tex;
    };
    img.src = url;
  }

  setSpinSpeed(speed: number) {
    this.opts.spinSpeed = clamp(speed, 0.2, 2.5);
  }

  setCursorTracking(on: boolean) {
    this.opts.cursorTracking = on;
    if (!on) {
      this.pointerTargetYaw = 0.0;
      this.pointerTargetPitch = 0.0;
      this.pointerTargetSquint = 0.0;
      this.lastPointerMs = -1e9;
    }
  }

  /** Whether a viewport point falls on the iris (the eye is drawn centered in the canvas). */
  onIris(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect();
    return (
      Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) <
      IRIS_HIT * Math.min(r.width, r.height)
    );
  }

  setClickEvolves(on: boolean) {
    this.opts.clickEvolves = on;
  }

  currentEye() {
    if (!this.isAuto) return this.holdDot;
    const t = ((this.autoT % LOOP_DUR) + LOOP_DUR) % LOOP_DUR;
    if (t < 1.55) return 13;
    for (let i = EYE_SEGMENTS.length - 1; i >= 0; i--) {
      if (t >= EYE_SEGMENTS[i].t0) return EYE_SEGMENTS[i].dot;
    }
    return 0;
  }

  get cycling() {
    return this.isAuto;
  }

  get grid(): [number, number] {
    return [this.GRID_COLS, this.GRID_ROWS];
  }

  resize() {
    const vw = Math.max(240, this.canvas.clientWidth);
    const vh = Math.max(240, this.canvas.clientHeight);
    const fullDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const dpr = fullDpr * this.renderScale;
    let rw = Math.round(vw * dpr);
    let rh = Math.round(vh * dpr);
    const maxDim = Math.max(rw, rh);
    if (maxDim > this.maxDimension) {
      const k = this.maxDimension / maxDim;
      rw = Math.round(rw * k);
      rh = Math.round(rh * k);
    }
    if (rw === this.W && rh === this.H && this.fboScene) return;
    this.W = rw;
    this.H = rh;
    // The grid follows the size the eye is shown at, not the buffer behind it.
    // When quality drops, the same glyphs get softer; the eye never breaks
    // into large blocks, and it does not re-tile as the buffer grows back.
    const full = fullDpr * Math.min(1, 2160 / (Math.max(vw, vh) * fullDpr));
    const fullW = vw * full;
    const fullH = vh * full;
    const fullCell =
      vw > vh
        ? Math.max(7.0, Math.min(10.0, fullH / 135))
        : Math.max(4.5, Math.min(10.0, fullW / 120));
    const cellW = Math.max(MIN_CELL, fullCell * (this.W / fullW));
    const cellH = cellW * (16 / 9);
    this.GRID_COLS = Math.max(48, Math.round(this.W / cellW));
    this.GRID_ROWS = Math.max(48, Math.round(this.H / cellH));

    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.destroyFBO(this.fboScene);
    this.destroyFBO(this.fboAscii);
    this.destroyFBO(this.fboBloomA);
    this.destroyFBO(this.fboBloomB);
    this.fboScene = this.makeFBO(this.W, this.H);
    this.fboAscii = this.makeFBO(this.W, this.H);
    this.fboBloomA = this.makeFBO(Math.max(64, this.W >> 1), Math.max(64, this.H >> 1));
    this.fboBloomB = this.makeFBO(Math.max(64, this.W >> 1), Math.max(64, this.H >> 1));
    if (!this.running && this.atlasTex) this.renderStill();
  }

  dispose() {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    for (const fn of this.cleanup) fn();
    this.cleanup = [];
    const gl = this.gl;
    if (!gl.isContextLost()) {
      if (this.pendingFrame) gl.deleteSync(this.pendingFrame);
      this.destroyFBO(this.fboScene);
      this.destroyFBO(this.fboAscii);
      this.destroyFBO(this.fboBloomA);
      this.destroyFBO(this.fboBloomB);
      if (this.atlasTex) gl.deleteTexture(this.atlasTex);
      for (const p of [
        this.progScene,
        this.progAscii,
        this.progExtract,
        this.progBlur,
        this.progComp,
      ])
        gl.deleteProgram(p);
      gl.deleteBuffer(this.quadBuf);
      gl.deleteVertexArray(this.vao);
    }
    this.audioCtx?.close().catch(() => {});
    this.audioCtx = null;
  }

  // ---------- internals ----------

  private report() {
    const eye = this.currentEye();
    if (eye !== this.lastReportedEye || this.isAuto !== this.lastReportedAuto) {
      this.lastReportedEye = eye;
      this.lastReportedAuto = this.isAuto;
      this.opts.onEyeChange?.(eye, this.isAuto);
    }
  }

  private buildGlyphAtlasTexture() {
    const gl = this.gl;
    const ss = 4;
    const gw = Math.round(CELL_BASE_W * ss);
    const gh = Math.round(CELL_BASE_H * ss);
    const cols = ALL_GLYPHS.length;
    const c = document.createElement("canvas");
    c.width = gw * cols;
    c.height = gh;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 44px ${this.opts.fontFamily}`;
    for (let i = 0; i < cols; i++) {
      const ch = ALL_GLYPHS[i];
      if (ch === " ") continue;
      ctx.fillText(ch, i * gw + gw * 0.5, gh * 0.52);
    }
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private compile(type: number, src: string) {
    const gl = this.gl;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(String(gl.getShaderInfoLog(s)));
    }
    return s;
  }

  private link(vsSrc: string, fsSrc: string) {
    const gl = this.gl;
    const p = gl.createProgram()!;
    const vs = this.compile(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compile(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(String(gl.getProgramInfoLog(p)));
    }
    return p;
  }

  private getUniforms(prog: WebGLProgram, names: string[]) {
    const map: Uniforms = {};
    for (const n of names) map[n] = this.gl.getUniformLocation(prog, n);
    return map;
  }

  private makeFBO(w: number, h: number): FBO {
    const gl = this.gl;
    const useHF = this.hasColorFloat;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (useHF) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (useHF && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
    return { fbo, tex, w, h };
  }

  private destroyFBO(obj: FBO | null) {
    if (!obj) return;
    this.gl.deleteFramebuffer(obj.fbo);
    this.gl.deleteTexture(obj.tex);
  }

  private drawQuad() {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
  }

  private renderState(st: State) {
    const gl = this.gl;
    const { W, H } = this;
    const fboScene = this.fboScene!,
      fboAscii = this.fboAscii!,
      fboBloomA = this.fboBloomA!,
      fboBloomB = this.fboBloomB!;
    const uScene = this.uScene,
      uAscii = this.uAscii,
      uExtract = this.uExtract,
      uBlur = this.uBlur,
      uComp = this.uComp;

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboScene.fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.progScene);
    gl.uniform2f(uScene.uRes, W, H);
    gl.uniform1f(uScene.uTime, st.t);
    // the dive flies into the pupil: hold the gaze still so the pupil stays dead center
    const gazeHold = Math.max(0, 1 - (this.zoom - 1) / 2);
    gl.uniform2f(uScene.uGaze, st.yaw * gazeHold, st.pitch * gazeHold);
    gl.uniform1f(uScene.uBlink, st.blink);
    gl.uniform1f(uScene.uSquint, st.squint);
    gl.uniform1i(uScene.uEyeMode, st.eyeMode);
    gl.uniform1f(uScene.uTomoeCount, st.tomoeCount);
    gl.uniform1f(uScene.uRot, st.rot);
    gl.uniform1f(uScene.uWake, st.wake);
    gl.uniform1f(uScene.uMangekyo, st.mangekyo);
    gl.uniform1f(uScene.uTearProg, st.tearProg);
    gl.uniform1f(uScene.uCrossExt, st.crossExt);
    gl.uniform1f(uScene.uByakuganSpread, st.byakuganSpread);
    gl.uniform1f(uScene.uByakuganPulse, st.byakuganPulse);
    gl.uniform1f(uScene.uBloomPulse, st.bloomPulse);
    const s0 = st.activeShocks[0],
      s1 = st.activeShocks[1];
    gl.uniform4f(uScene["uShockwaves[0]"], s0.age, s0.str, s0.tint[0], s0.tint[1]);
    gl.uniform4f(uScene["uShockwaves[1]"], s1.age, s1.str, s1.tint[0], s1.tint[1]);
    gl.uniform2f(uScene["uShockB[0]"], s0.tint[2], 0);
    gl.uniform2f(uScene["uShockB[1]"], s1.tint[2], 0);
    gl.uniform1f(uScene.uZoom, this.zoom);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.moonTex ?? this.atlasTex);
    gl.uniform1i(uScene.uMoon, 2);
    gl.uniform2f(uScene.uMoonP, this.moonTex ? this.moonMix : 0, this.moonSize);
    this.drawQuad();

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboAscii.fbo);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.progAscii);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fboScene.tex);
    gl.uniform1i(uAscii.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.uniform1i(uAscii.uAtlas, 1);
    gl.uniform2f(uAscii.uRes, W, H);
    gl.uniform2f(uAscii.uGrid, this.GRID_COLS, this.GRID_ROWS);
    gl.uniform3f(uAscii.uDarkTint, st.darkTint[0], st.darkTint[1], st.darkTint[2]);
    gl.uniform1f(uAscii.uTime, st.t);
    this.drawQuad();

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboBloomA.fbo);
    gl.viewport(0, 0, fboBloomA.w, fboBloomA.h);
    gl.useProgram(this.progExtract);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fboAscii.tex);
    gl.uniform1i(uExtract.uAscii, 0);
    this.drawQuad();

    gl.useProgram(this.progBlur);
    for (let it = 0; it < 2; it++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboBloomB.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboBloomA.tex);
      gl.uniform1i(uBlur.uTex, 0);
      gl.uniform2f(uBlur.uDir, 1.0 / fboBloomA.w, 0.0);
      this.drawQuad();

      gl.bindFramebuffer(gl.FRAMEBUFFER, fboBloomA.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboBloomB.tex);
      gl.uniform1i(uBlur.uTex, 0);
      gl.uniform2f(uBlur.uDir, 0.0, 1.0 / fboBloomA.h);
      this.drawQuad();
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.progComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fboAscii.tex);
    gl.uniform1i(uComp.uAscii, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fboBloomA.tex);
    gl.uniform1i(uComp.uBloom, 1);
    gl.uniform2f(uComp.uRes, W, H);
    gl.uniform2f(uComp.uGrid, this.GRID_COLS, this.GRID_ROWS);
    gl.uniform3f(uComp.uAuraTint, st.auraTint[0], st.auraTint[1], st.auraTint[2]);
    gl.uniform1f(uComp.uBloomGain, 1.0 + st.bloomPulse * 0.45);
    gl.uniform1f(uComp.uGlitch, st.glitch);
    gl.uniform1f(uComp.uTime, st.t);
    this.drawQuad();
  }

  private applyEyeSwap(dotIdx: number, pauseOnEye: boolean) {
    const seg = EYE_SEGMENTS[dotIdx];
    this.fxShock = { age: 0.0, tint: auraTintForDot(dotIdx) };
    if (pauseOnEye) {
      this.isAuto = false;
      this.holdDot = dotIdx;
      this.holdElapsed = 0.0;
      this.holdRot = getTheta(seg.t0 + 0.16);
    } else {
      this.isAuto = true;
      this.autoT = seg.t0 + 0.16;
      this.lastAutoTheta = getTheta(this.autoT);
    }
  }

  private ensureAudio() {
    if (!this.audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.audioCtx = new AC();
    }
    if (this.audioCtx && this.audioCtx.state === "suspended")
      this.audioCtx.resume().catch(() => {});
    return this.audioCtx;
  }

  private playOcularSfx(kind: "evolve" | "glitch", dotIdx: number) {
    if (!this.soundOn) return;
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === "evolve") {
      const subOsc = ctx.createOscillator();
      subOsc.type = "sine";
      subOsc.frequency.setValueAtTime(55, now + 0.05);
      subOsc.frequency.exponentialRampToValueAtTime(37, now + 0.45);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, now + 0.05);
      subGain.gain.linearRampToValueAtTime(0.18, now + 0.08);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      subOsc.connect(subGain).connect(ctx.destination);
      subOsc.start(now + 0.05);
      subOsc.stop(now + 0.48);

      const chimeFreq = dotIdx === 8 ? 1046.5 : dotIdx === 12 || dotIdx === 13 ? 659.25 : 880.0;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(chimeFreq, now + 0.06);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now + 0.06);
      cGain.gain.linearRampToValueAtTime(0.055, now + 0.085);
      cGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
      osc.connect(cGain).connect(ctx.destination);
      osc.start(now + 0.06);
      osc.stop(now + 0.58);
    } else {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(920, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(lp).connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  }

  private updatePointerFromEvent(e: PointerEvent) {
    if (!this.opts.cursorTracking) return;
    // The original measures against the window; here the eye is centered in the canvas.
    const rect = this.canvas.getBoundingClientRect();
    const vw = rect.width || 1;
    const vh = rect.height || 1;
    const eyeX = rect.left + vw * 0.5;
    const eyeY = rect.top + vh * 0.5;
    const normScale = Math.min(vw, vh) * 0.5;
    const nx = (e.clientX - eyeX) / Math.max(1, normScale);
    const ny = (e.clientY - eyeY) / Math.max(1, normScale);
    this.pointerTargetYaw = clamp(nx * 0.48, -0.52, 0.52);
    this.pointerTargetPitch = clamp(ny * 0.4, -0.34, 0.34);

    const eyeRadiusPx = vw > vh ? (0.9 / 2.55) * vh : 0.45 * vw;
    const distPupil = Math.hypot(
      (e.clientX - eyeX) / Math.max(1, eyeRadiusPx),
      (e.clientY - eyeY) / Math.max(1, eyeRadiusPx)
    );
    this.pointerTargetSquint = distPupil < 0.46 ? smoothstep(0.46, 0.12, distPupil) * 0.88 : 0.0;
    this.lastPointerMs = performance.now();
  }

  private bindEvents() {
    const canvas = this.canvas;
    const on = <K extends keyof WindowEventMap>(
      target: Window | HTMLElement,
      type: K,
      fn: (e: WindowEventMap[K]) => void,
      opts?: AddEventListenerOptions
    ) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, opts));
    };

    on(canvas, "pointerdown", (e) => {
      this.isPointerDown = true;
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.updatePointerFromEvent(e);
    });
    on(window, "pointermove", (e) => this.updatePointerFromEvent(e), { passive: true });
    on(window, "pointerup", (e) => {
      const wasDown = this.isPointerDown;
      this.isPointerDown = false;
      if (
        this.opts.clickEvolves &&
        wasDown &&
        e.target === canvas &&
        this.onIris(e.clientX, e.clientY)
      ) {
        if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) < 10) {
          this.jumpToEye(this.stepInSequence(1), !this.isAuto);
        }
      }
    });
    on(window, "pointercancel", () => {
      this.isPointerDown = false;
    });

    const onLost = (e: Event) => {
      e.preventDefault();
      this.stop();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    this.cleanup.push(() => canvas.removeEventListener("webglcontextlost", onLost));
  }

  /** Step the render scale down (1, 0.75, 0.5) when most recent frames take over 40 ms. */
  private adaptQuality(frameSec: number) {
    if (this.renderScale <= 0.5) return;
    if (this.maxDimension === 640) {
      this.smoothFrames = frameSec < 0.042 ? this.smoothFrames + 1 : 0;
      if (this.smoothFrames === 4) {
        this.maxDimension = 2160;
        this.resize();
      }
    }
    if (this.stalled) {
      // The first seconds of a page load stall good GPUs too. After three
      // seconds of on-time frames, let the eye climb back, once.
      this.smoothFrames = frameSec < 0.03 ? this.smoothFrames + 1 : 0;
      if (this.smoothFrames >= 90 && !this.recovered) {
        this.recovered = true;
        this.stalled = false;
        this.smoothFrames = 0;
        this.maxDimension = 640;
        this.resize();
      }
    }
    this.stalledFrames = frameSec > 0.16 ? this.stalledFrames + 1 : 0;
    if (this.stalledFrames === 3 && this.maxDimension > 384) {
      // Some software renderers mask their identity. Require sustained stalls.
      this.maxDimension = 384;
      this.stalled = true;
      this.smoothFrames = 0;
      this.resize();
    }
    if (frameSec > 0.25) return; // tab switch or hitch, not a real frame time
    this.sampledFrames++;
    if (frameSec > 0.04) this.slowFrames++;
    if (this.sampledFrames < 60) return;
    if (this.slowFrames > 40) {
      this.renderScale = this.renderScale > 0.75 ? 0.75 : 0.5;
      this.resize();
    }
    this.sampledFrames = 0;
    this.slowFrames = 0;
  }

  private tick = (nowMs: number) => {
    if (!this.running) return;
    if (this.gl.isContextLost()) {
      this.running = false;
      return;
    }
    if (!this.lastRafMs) this.lastRafMs = nowMs;
    const rawDt = Math.max(0.0, (nowMs - this.lastRafMs) / 1000);
    if (this.opts.adaptiveQuality && this.lastRafMs !== nowMs) this.adaptQuality(rawDt);
    const dt = Math.min(0.05, rawDt);
    this.lastRafMs = nowMs;
    this.liveTime += dt;

    let fxBlink = 0.0;
    if (this.fxBlinkAge >= 0.0) {
      this.fxBlinkAge += rawDt;
      if (this.pendingSwap && this.fxBlinkAge >= 0.058) {
        this.applyEyeSwap(this.pendingSwap.dot, this.pendingSwap.pause);
        this.pendingSwap = null;
      }
      fxBlink = interactiveBlinkEnv(this.fxBlinkAge);
      if (this.fxBlinkAge > 0.22) this.fxBlinkAge = -1.0;
    }

    let fxGlitch = 0.0;
    if (this.fxGlitchAge >= 0.0) {
      this.fxGlitchAge += rawDt;
      if (this.fxGlitchAge < 0.3)
        fxGlitch = this.fxGlitchAmp * Math.pow(1.0 - this.fxGlitchAge / 0.3, 1.6);
      else this.fxGlitchAge = -1.0;
    }

    if (this.fxShock) {
      this.fxShock.age += rawDt;
      if (this.fxShock.age >= 0.75) this.fxShock = null;
    }

    let st: State;
    if (this.isAuto) {
      const prevT = this.autoT;
      this.autoT = (this.autoT + dt) % LOOP_DUR;
      const thNow = getTheta(this.autoT);
      let dTheta = thNow - this.lastAutoTheta;
      if (this.autoT < prevT) dTheta += thetaTable()[INT_N];
      this.lastAutoTheta = thNow;
      this.autoRotAccum += dTheta * this.opts.spinSpeed;
      st = computeState(this.autoT);
      st.rot = this.autoRotAccum;
    } else {
      this.holdElapsed += dt;
      let holdSpeed = this.holdDot === 6 ? 110.0 : this.holdDot === 8 ? 95.0 : 140.0;
      if (
        (this.holdDot === 1 || this.holdDot === 2 || this.holdDot === 3) &&
        this.holdElapsed < 0.75
      ) {
        holdSpeed = mix(540.0, 155.0, easeInOutCubic(this.holdElapsed / 0.75));
      }
      this.holdRot += holdSpeed * this.opts.spinSpeed * DEG * dt;
      st = computeHoldState(this.holdDot, this.holdElapsed, this.holdRot, this.liveTime);
    }

    const damp = 1.0 - Math.exp(-dt * 12.0);
    this.pointerYaw += (this.pointerTargetYaw - this.pointerYaw) * damp;
    this.pointerPitch += (this.pointerTargetPitch - this.pointerPitch) * damp;
    this.pointerSquint +=
      (this.pointerTargetSquint - this.pointerSquint) * (1.0 - Math.exp(-dt * 10.0));

    const pointerIdle = (nowMs - this.lastPointerMs) / 1000.0;
    const pointerActive = this.opts.cursorTracking && (this.isPointerDown || pointerIdle < 2.0);
    const targetBlend = pointerActive ? 1.0 : 0.0;
    this.pointerBlend +=
      (targetBlend - this.pointerBlend) * (1.0 - Math.exp(-dt * (pointerActive ? 12.0 : 3.5)));

    st.yaw = mix(st.yaw, this.pointerYaw, this.pointerBlend);
    st.pitch = mix(st.pitch, this.pointerPitch, this.pointerBlend);
    st.squint = Math.max(st.squint, this.pointerSquint * this.pointerBlend);
    st.blink = Math.max(st.blink, fxBlink);
    st.glitch = Math.max(st.glitch, fxGlitch);

    if (this.fxShock) {
      st.activeShocks[1] = { age: this.fxShock.age, str: 1.0, tint: this.fxShock.tint };
    }

    // Keep at most one frame in flight. Scroll and input still advance above.
    const gl = this.gl;
    if (!this.pendingFrame || gl.clientWaitSync(this.pendingFrame, 0, 0) !== gl.TIMEOUT_EXPIRED) {
      if (this.pendingFrame) gl.deleteSync(this.pendingFrame);
      this.renderState(st);
      this.pendingFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      this.report();
    }
    this.raf = requestAnimationFrame(this.tick);
  };
}

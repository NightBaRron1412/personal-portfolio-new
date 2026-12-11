/**
 * Pure helpers for the ASCII eye. Kept free of DOM and WebGL so they can be
 * unit tested and shared by the WebGL renderer and the 2D fallback.
 */

export const EYE_STAGES = [
  { id: 0, name: "Embedded", detail: "Lens rings" },
  { id: 1, name: "Cloud and HPC", detail: "Orbiting arcs" },
  { id: 2, name: "Research", detail: "Aperture blades" },
  { id: 3, name: "GPU drivers", detail: "Circuit traces" },
] as const;

export type EyeStage = 0 | 1 | 2 | 3;

export const nextStage = (s: EyeStage): EyeStage => ((s + 1) % EYE_STAGES.length) as EyeStage;

/** Frame-rate independent exponential smoothing: 1 - exp(-dt * lambda). */
export function damp(current: number, target: number, dt: number, lambda = 12): number {
  return current + (target - current) * (1 - Math.exp(-dt * lambda));
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Slow wandering gaze used when the pointer has been idle. Stays inside -1..1. */
export function autopilotGaze(t: number): [number, number] {
  const x = Math.sin(t * 0.43) * 0.62 + Math.sin(t * 1.07) * 0.18;
  const y = Math.sin(t * 0.31 + 1.3) * 0.45 + Math.sin(t * 0.83) * 0.12;
  return [clamp(x, -1, 1), clamp(y, -1, 1)];
}

/**
 * Eyelid openness for a blink that started `elapsed` seconds ago.
 * Closes in the first 40% of `duration`, reopens in the rest. 1 = fully open.
 */
export function blinkOpenness(elapsed: number, duration = 0.22): number {
  if (elapsed < 0 || elapsed >= duration) return 1;
  const k = elapsed / duration;
  return k < 0.4 ? 1 - k / 0.4 : (k - 0.4) / 0.6;
}

/** Glitch intensity for a burst that started `elapsed` seconds ago: (1 - t)^1.6. */
export function glitchIntensity(elapsed: number, duration = 0.3): number {
  if (elapsed < 0 || elapsed >= duration) return 0;
  return Math.pow(1 - elapsed / duration, 1.6);
}

/** Map a pointer position inside a rect to gaze in -1..1 (y up), with reach > 1 clamped. */
export function pointerToGaze(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  reach = 1.6,
): [number, number] {
  const nx = ((clientX - rect.left) / rect.width - 0.5) * 2 * reach;
  const ny = -((clientY - rect.top) / rect.height - 0.5) * 2 * reach;
  return [clamp(nx, -1, 1), clamp(ny, -1, 1)];
}

/** Glyph cell width in device px for a canvas: aims for ~`columns` cells across, min 6 px. */
export function cellWidthFor(canvasWidth: number, columns: number, dpr: number): number {
  return Math.max(Math.round(6 * dpr), Math.round(canvasWidth / Math.max(20, columns)));
}

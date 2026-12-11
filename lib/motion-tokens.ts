/**
 * Aperture motion tokens. One place for timing so CSS (globals.css @theme),
 * GSAP and Framer Motion all move the same way.
 *
 * Personality: spring-like and precise. Things settle, they do not bounce.
 */

/** cubic-bezier control points, usable by Framer Motion and CustomEase. */
export const EASE = {
  /** Default for UI transitions and reveals. */
  spring: [0.32, 0.72, 0, 1],
  /** Large type and scroll entrances. */
  outExpo: [0.16, 1, 0.3, 1],
} as const;

/** Seconds (GSAP and Framer Motion both use seconds). */
export const DURATION = {
  micro: 0.14,
  hover: 0.24,
  button: 0.42,
  reveal: 0.72,
  setPiece: 1.2,
} as const;

/** Seconds between items. */
export const STAGGER = {
  chars: 0.04,
  words: 0.06,
  lines: 0.08,
  cards: 0.11,
} as const;

/** Entrance offset in px for the default reveal. */
export const REVEAL_Y = 14;

export const toCubicBezier = (e: readonly number[]) => `cubic-bezier(${e.join(", ")})`;

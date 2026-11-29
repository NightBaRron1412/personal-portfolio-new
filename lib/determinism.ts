/**
 * Real floating-point arithmetic behind the hero figure.
 * Summing the same numbers in a different order changes the last digits, because
 * IEEE-754 addition isn't associative. A dynamically scheduled parallel reduction
 * hands chunks to threads in whatever order they free up, so each run differs.
 */

export const N = 10_000;
export const THREADS = 8;
const CHUNK = 64;

/** mulberry32: tiny seeded PRNG, so server and client render identical first frames. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Literal powers of ten: parsed with correct rounding by every engine.
const SCALE = [1e-3, 1e-2, 1e-1, 1, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6];

/**
 * Mixed signs across ten orders of magnitude: cancellation, the case where rounding bites.
 * Only IEEE-754 basic operations are used (no Math.pow / `**`, whose last bits vary
 * between JS engines), so server and every browser compute bit-identical inputs.
 */
export function makeValues(n = N, seed = 1412): Float64Array {
  const r = rng(seed);
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) v[i] = (r() - 0.5) * (0.5 + r()) * SCALE[Math.floor(r() * SCALE.length)];
  return v;
}

const chunkSum = (v: Float64Array, c: number) => {
  let s = 0;
  for (let i = c * CHUNK, end = Math.min(v.length, i + CHUNK); i < end; i++) s += v[i];
  return s;
};

/** Static schedule + fixed combine order: the same answer every run. */
export function deterministicSum(v: Float64Array): number {
  const chunks = Math.ceil(v.length / CHUNK);
  const partial = new Array<number>(THREADS).fill(0);
  for (let c = 0; c < chunks; c++) partial[c % THREADS] += chunkSum(v, c);
  return partial.reduce((a, b) => a + b, 0);
}

/** Dynamic schedule: chunks land on whichever thread is free; partials combine as threads finish. */
export function parallelSum(v: Float64Array, random: () => number): number {
  const chunks = Math.ceil(v.length / CHUNK);
  const partial = new Array<number>(THREADS).fill(0);
  for (let c = 0; c < chunks; c++) partial[Math.floor(random() * THREADS)] += chunkSum(v, c);
  // finish order is a random permutation
  for (let i = partial.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [partial[i], partial[j]] = [partial[j], partial[i]];
  }
  return partial.reduce((a, b) => a + b, 0);
}

export const fmt = (x: number) => x.toPrecision(17);

/** Index of the first character where two formatted results disagree (or -1). */
export function firstDiff(a: string, b: string): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return i;
  return -1;
}

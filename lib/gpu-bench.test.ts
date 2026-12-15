import { describe, it, expect } from "vitest";
import { fillRandom, verifySamples } from "./gpu-bench";

function matmul(A: Float32Array, B: Float32Array, n: number) {
  const C = new Float32Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let k = 0; k < n; k++) s = Math.fround(s + Math.fround(A[i * n + k] * B[k * n + j]));
      C[i * n + j] = s;
    }
  return C;
}

describe("gpu bench verification", () => {
  const n = 32;
  const A = new Float32Array(n * n);
  const B = new Float32Array(n * n);
  fillRandom(A, 42);
  fillRandom(B, 1337);

  it("fills deterministic values in [-1, 1)", () => {
    const again = new Float32Array(n * n);
    fillRandom(again, 42);
    expect(Array.from(again)).toEqual(Array.from(A));
    expect(Math.min(...A)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...A)).toBeLessThan(1);
  });

  it("passes a float32 product within the tolerance", () => {
    const C = matmul(A, B, n);
    expect(verifySamples(A, B, C, n, 200)).toBeLessThan(1e-5);
  });

  it("catches a wrong answer", () => {
    const C = matmul(A, B, n);
    C.fill(0);
    expect(verifySamples(A, B, C, n, 50)).toBeGreaterThan(1e-2);
  });

  it("reports NaN as a failure", () => {
    const C = matmul(A, B, n).fill(Number.NaN);
    expect(verifySamples(A, B, C, n, 5)).toBe(Infinity);
  });
});

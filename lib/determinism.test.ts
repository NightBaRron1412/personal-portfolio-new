import { describe, it, expect } from "vitest";
import { makeValues, deterministicSum, parallelSum, rng, fmt, firstDiff } from "./determinism";

describe("determinism figure math", () => {
  const v = makeValues();

  it("fixed-order sum is identical every run", () => {
    const runs = Array.from({ length: 6 }, () => fmt(deterministicSum(v)));
    expect(new Set(runs).size).toBe(1);
  });

  it("dynamically scheduled sums actually disagree (the figure isn't faked)", () => {
    const runs = Array.from({ length: 6 }, (_, i) => fmt(parallelSum(v, rng(i + 1))));
    expect(new Set(runs).size).toBeGreaterThan(2);
  });

  it("firstDiff finds the first disagreeing digit", () => {
    expect(firstDiff("1234.5678", "1234.5699")).toBe(7);
    expect(firstDiff("1.0", "1.0")).toBe(-1);
  });
});

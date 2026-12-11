import { describe, expect, it } from "vitest";
import {
  autopilotGaze,
  blinkOpenness,
  cellWidthFor,
  damp,
  glitchIntensity,
  nextStage,
  pointerToGaze,
} from "./eye-math";

describe("eye math", () => {
  it("cycles through the four stages", () => {
    expect([nextStage(0), nextStage(1), nextStage(2), nextStage(3)]).toEqual([1, 2, 3, 0]);
  });

  it("damps toward the target independent of frame rate", () => {
    let a = 0;
    for (let i = 0; i < 60; i++) a = damp(a, 1, 1 / 60);
    let b = 0;
    for (let i = 0; i < 30; i++) b = damp(b, 1, 1 / 30);
    expect(a).toBeCloseTo(b, 6);
    expect(a).toBeGreaterThan(0.99);
  });

  it("keeps autopilot gaze inside the unit square", () => {
    for (let t = 0; t < 200; t += 0.37) {
      const [x, y] = autopilotGaze(t);
      expect(Math.abs(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(y)).toBeLessThanOrEqual(1);
    }
  });

  it("blinks closed and back open", () => {
    expect(blinkOpenness(0)).toBe(1);
    expect(blinkOpenness(0.088)).toBeCloseTo(0, 5);
    expect(blinkOpenness(0.22)).toBe(1);
    expect(blinkOpenness(0.15)).toBeGreaterThan(0);
    expect(blinkOpenness(-1)).toBe(1);
  });

  it("decays a glitch burst to zero", () => {
    expect(glitchIntensity(0)).toBe(1);
    expect(glitchIntensity(0.15)).toBeLessThan(0.5);
    expect(glitchIntensity(0.3)).toBe(0);
  });

  it("maps pointer to gaze with y up and clamps", () => {
    const rect = { left: 0, top: 0, width: 200, height: 100 };
    expect(pointerToGaze(100, 50, rect)).toEqual([0, -0]);
    expect(pointerToGaze(200, 0, rect)).toEqual([1, 1]);
    expect(pointerToGaze(-500, 900, rect)).toEqual([-1, -1]);
  });

  it("never makes glyph cells smaller than 6 css px", () => {
    expect(cellWidthFor(390 * 3, 400, 3)).toBe(18);
    expect(cellWidthFor(1440, 120, 1)).toBe(12);
  });
});

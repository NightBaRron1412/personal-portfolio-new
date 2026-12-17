/** The share of About's pinned story each beat takes (the rest is the hold at the end). */
export const ABOUT_SCAN = [0, 0.22] as const;
export const ABOUT_TRACE = [0.22, 0.97] as const;

/** About's runway, when About is one pinned scene (motion on). */
export function aboutRunway(el: Element) {
  return el.closest<HTMLElement>('[data-about-runway][data-pin="on"]');
}

/** A ScrollTrigger start or end at a share of About's story. */
export function aboutAt(runway: HTMLElement, f: number) {
  return () => {
    const story = Math.max(
      1,
      runway.offsetHeight -
        (runway.querySelector<HTMLElement>("[data-ab-stage]")?.offsetHeight || window.innerHeight)
    );
    return `top ${(-f * story).toFixed(0)}px`;
  };
}

// Shared by the DOM framing and the existing WebGL portrait. Nothing is
// uploaded or read back from the canvas as the camera enters the pupil.
export const eyeDive = new WeakMap<HTMLElement, number>();

// CSS px per iris unit on the unscaled portrait canvas, kept by the WebGL
// portrait so the dive can open Skills exactly inside the pupil.
export const irisPx = new WeakMap<HTMLElement, number>();

const ss01 = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The pupil's radius in iris units at this dive progress (matches the shader). */
export function pupilRadius(dive: number) {
  if (dive <= 0.5) return 0;
  const open = ss01(0.5, 0.86, dive);
  const zoom = 2 ** (4.6 * ss01(0, 0.82, dive));
  return (0.24 + (2.8 - 0.24) * open * open) * zoom;
}

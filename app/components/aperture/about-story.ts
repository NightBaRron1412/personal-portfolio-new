/** The share of About's pinned story each beat takes (the rest is the hold at the end). */
export const ABOUT_SCAN = [0, 0.22] as const;
export const ABOUT_TRACE = [0.22, 0.97] as const;

/** About's runway, when About is one pinned scene (motion on). */
export function aboutRunway(el: Element) {
  return el.closest<HTMLElement>('[data-about-runway][data-pin="on"]');
}

/** A ScrollTrigger start or end at a share of About's story. */
export function aboutAt(runway: HTMLElement, f: number, desktop = f) {
  return () => {
    const story = Math.max(
      1,
      runway.offsetHeight -
        (runway.querySelector<HTMLElement>("[data-ab-stage]")?.offsetHeight || window.innerHeight)
    );
    const progress = matchMedia("(min-width: 1024px)").matches ? desktop : f;
    return `top ${(-progress * story).toFixed(0)}px`;
  };
}

// Shared by the DOM framing and the existing WebGL portrait. Nothing is
// uploaded or read back from the canvas as the camera enters the pupil.
export const eyeDive = new WeakMap<HTMLElement, number>();

// The camera stays on the pupil until the last photo pixels have closed.
export const PUPIL_CLOSED = 0.54;

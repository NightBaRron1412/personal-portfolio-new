/** The share of About's pinned story each beat takes (the rest is the hold at the end). */
export const ABOUT_SCAN = [0, 0.3] as const;
export const ABOUT_TRACE = [0.3, 0.8] as const;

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

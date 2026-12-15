/**
 * In-page navigation hook. The Aperture layer registers a navigator (the
 * genjutsu transition plus Lenis); until then, or when it declines, callers
 * fall back to native scrolling.
 */
export type Navigator = (id: string) => boolean;

let current: Navigator | null = null;

export function setNavigator(fn: Navigator | null) {
  current = fn;
}

/** Returns true when a registered navigator handled the jump. */
export function navigateTo(id: string) {
  return current ? current(id) : false;
}

/**
 * Where a jump to a section should land: its header row (marked with
 * data-section-head, which carries the scroll margin for the fixed nav), not the
 * section's top padding and separator above it.
 */
export function anchorFor(el: HTMLElement): HTMLElement {
  return el.querySelector<HTMLElement>("[data-section-head]") ?? el;
}

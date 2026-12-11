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

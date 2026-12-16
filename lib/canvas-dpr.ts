/**
 * Pixel ratio for full-screen decorative canvases. Phones (touch-first) cap
 * at 1.5: on a 3x iPhone each full-bleed canvas otherwise holds ~4 MB more,
 * and iOS closes a tab that holds too much. Desktops keep a sharp 2x.
 */
export function canvasDpr() {
  const dpr = window.devicePixelRatio || 1;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return Math.min(dpr, touch ? 1.5 : 2);
}

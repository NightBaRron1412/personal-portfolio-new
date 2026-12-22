/** Small helpers shared by the scroll-driven SVG figures. */
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const NS = "http://www.w3.org/2000/svg";
// colors go through style so the light theme's tokens apply as well
export const EM = "var(--ap-ember)";
export const EMT = "var(--ap-ember-text)";
export const INK = "var(--ap-ink)";
export const MUT = "var(--ap-ink-muted)";
export const LINE = "var(--ap-hairline-strong)";
const PAINT = new Set(["fill", "stroke"]);

export function el<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attrs: Record<string, string | number>,
  text?: string
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  let style = "";
  for (const [k, v] of Object.entries(attrs)) {
    if (PAINT.has(k) && String(v).startsWith("var(")) style += `${k}:${v};`;
    else e.setAttribute(k, String(v));
  }
  if (style) e.setAttribute("style", style);
  if (text != null) e.textContent = text;
  parent.appendChild(e);
  return e;
}
export const paint = (e: Element, k: "fill" | "stroke", v: string) =>
  (e as SVGElement).style.setProperty(k, v);

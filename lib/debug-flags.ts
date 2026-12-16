/**
 * Debug switches for hunting a phone crash: `?f=ds2d,board2d` turns the named
 * effects into their 2D fallbacks. Harmless without the parameter.
 */
export function debugFlag(name: string): boolean {
  if (typeof window === "undefined") return false;
  const f = new URLSearchParams(window.location.search).get("f");
  return !!f && f.split(",").includes(name);
}

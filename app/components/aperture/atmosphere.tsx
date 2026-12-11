import { BloodMoon } from "./blood-moon";
import { SkyCrows } from "./crows";

/**
 * Background layers behind the hero eye: a blood moon and drifting mist (CSS,
 * screen-blended over the opaque eye canvas), plus crows crossing the sky on a
 * normal layer so their dark bodies read against the black.
 */
export function HeroAtmosphere() {
  return (
    <>
      <div aria-hidden className="ap-atmo pointer-events-none absolute inset-0 overflow-hidden">
        <BloodMoon className="ap-moon" />
        <div className="ap-mist ap-mist-a" />
        <div className="ap-mist ap-mist-b" />
      </div>
      <SkyCrows className="absolute inset-0" />
    </>
  );
}

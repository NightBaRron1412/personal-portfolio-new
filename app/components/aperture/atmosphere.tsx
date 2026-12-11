import { CROW_PATH } from "./crow-path";

/**
 * Background layers behind the hero eye: a blood moon, drifting mist, and a
 * few crows crossing the sky. CSS only (see .ap-atmo in globals.css), so it
 * costs nothing on the main thread and stops for reduced motion.
 */
export function HeroAtmosphere() {
  return (
    <div aria-hidden className="ap-atmo pointer-events-none absolute inset-0 overflow-hidden">
      <div className="ap-moon" />
      <div className="ap-mist ap-mist-a" />
      <div className="ap-mist ap-mist-b" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className={`ap-sky-crow ap-sky-crow-${i}`}>
          <svg viewBox="0 0 64 40" fill="currentColor">
            <path d={CROW_PATH} />
          </svg>
        </div>
      ))}
    </div>
  );
}

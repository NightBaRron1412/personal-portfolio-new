import type { SVGProps } from "react";

// One tomoe (magatama) pointing up, around a 100x100 center: round head, tail sweeping counterclockwise.
const TOMOE = "M0 -37 A9 9 0 0 1 0 -19 A17 17 0 0 0 -19 -9 A24 24 0 0 1 0 -37 Z";

/** Three-tomoe Sharingan mark. `ring` draws the iris ring and pupil. */
export function TomoeMark({ ring = true, ...props }: SVGProps<SVGSVGElement> & { ring?: boolean }) {
  return (
    <svg viewBox="-50 -50 100 100" fill="currentColor" aria-hidden focusable="false" {...props}>
      {ring ? (
        <circle r="28" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.55" />
      ) : null}
      {ring ? <circle r="8" /> : null}
      {[0, 120, 240].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <circle cy="-28" r="9" />
          <path d={TOMOE} />
        </g>
      ))}
    </svg>
  );
}

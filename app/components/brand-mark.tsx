/**
 * BrandMark: a Mangekyō-style pinwheel (three curved blades around the pupil),
 * matching the favicon and app icons. Inline SVG: crisp at any size, no request.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="-32 -32 64 64" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="brandmark-iris" cx="0" cy="0" r="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff3b4e" />
          <stop offset="0.7" stopColor="#e3112a" />
          <stop offset="1" stopColor="#9c0a1c" />
        </radialGradient>
      </defs>
      <circle r="31" fill="#070203" />
      <circle r="27" fill="url(#brandmark-iris)" />
      <g fill="#070203">
        <circle r="5.2" />
        <path d={BLADE} />
        <path d={BLADE} transform="rotate(120)" />
        <path d={BLADE} transform="rotate(240)" />
      </g>
      <circle r="27" fill="none" stroke="#070203" strokeWidth="2.4" />
    </svg>
  );
}

const BLADE = "M-3.6 -3.4 C -6 -13 -1 -24.5 9.5 -27.6 C 3.5 -21.5 2.6 -12 4.6 -2.2 Z";

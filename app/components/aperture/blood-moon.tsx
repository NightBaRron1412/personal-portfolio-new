/**
 * A blood moon for the hero sky: limb-darkened disc lit from the upper left,
 * procedural maria (SVG turbulence), a bright limb and a soft halo.
 * Static SVG, so it costs nothing per frame.
 */
export function BloodMoon({ className }: { className?: string }) {
  return (
    <svg viewBox="-260 -260 520 520" className={className} aria-hidden focusable="false">
      <defs>
        <radialGradient id="ap-moon-halo" r="0.5">
          <stop offset="0.36" stopColor="#ff3347" stopOpacity="0.32" />
          <stop offset="0.5" stopColor="#d0102a" stopOpacity="0.12" />
          <stop offset="1" stopColor="#7a0614" stopOpacity="0" />
        </radialGradient>
        {/* lit from upper left, darkening toward the limb */}
        <radialGradient id="ap-moon-disc" cx="0.4" cy="0.38" r="0.66">
          <stop offset="0" stopColor="#ff8a78" />
          <stop offset="0.38" stopColor="#f0283c" />
          <stop offset="0.78" stopColor="#a10c1f" />
          <stop offset="1" stopColor="#3d0309" />
        </radialGradient>
        <radialGradient id="ap-moon-rim" r="0.5">
          <stop offset="0.86" stopColor="#ff6070" stopOpacity="0" />
          <stop offset="0.985" stopColor="#ff6070" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff6070" stopOpacity="0" />
        </radialGradient>
        {/* maria: a few large soft blotches that darken the disc */}
        <filter id="ap-moon-maria" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.0065" numOctaves="4" seed="23" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 2.75" />
          <feGaussianBlur stdDeviation="2.2" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>

      <circle r="255" fill="url(#ap-moon-halo)" />
      <circle r="150" fill="url(#ap-moon-disc)" />
      <circle r="150" fill="#2a0309" opacity="0.5" filter="url(#ap-moon-maria)" />
      <circle r="152" fill="url(#ap-moon-rim)" />
    </svg>
  );
}

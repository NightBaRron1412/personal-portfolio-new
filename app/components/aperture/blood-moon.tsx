/**
 * The blood moon in the hero sky: NASA's LRO color map of the Moon (public
 * domain, NASA SVS CGI Moon Kit) rendered as a lit sphere and toned crimson,
 * with a soft atmospheric halo behind it. One static image.
 */
export function BloodMoon({ className }: { className?: string }) {
  return (
    <div aria-hidden className={className}>
      <div className="ap-moon-halo" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/blood-moon.webp"
        fetchPriority="low"
        alt=""
        width={960}
        height={960}
        decoding="async"
        className="ap-moon-img"
      />
    </div>
  );
}

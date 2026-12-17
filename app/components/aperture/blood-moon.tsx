"use client";

import { useEffect, useState } from "react";

const SRC = "/images/blood-moon.webp";

/**
 * The blood moon in the hero sky: NASA's LRO color map of the Moon (public
 * domain, NASA SVS CGI Moon Kit) rendered as a lit sphere and toned crimson,
 * with a soft atmospheric halo behind it. One static image.
 *
 * The moon only shows once the visitor has dived through the eye, so it is
 * requested after the page has loaded. On a slow phone network its 93 KB
 * used to compete with the scripts and fonts the first screen needs.
 */
export function BloodMoon({ className }: { className?: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const show = () => setSrc(SRC);
    if (document.readyState === "complete") return show();
    window.addEventListener("load", show, { once: true });
    return () => window.removeEventListener("load", show);
  }, []);
  return (
    <div aria-hidden className={className}>
      <div className="ap-moon-halo" />
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={960}
          height={960}
          decoding="async"
          className="ap-moon-img"
        />
      ) : null}
    </div>
  );
}

"use client";

import { profile } from "@/data/profile";
import { Marquee } from "@/components/ui/marquee";
import { MARKS } from "./aperture/marks";
import { Reveal } from "./reveal";

// unique orgs (experience + schools), preserving order
const ORGS = (() => {
  const seen = new Set<string>();
  const list: { name: string; logo?: string }[] = [];
  for (const job of profile.experience) {
    if (!seen.has(job.company)) {
      seen.add(job.company);
      list.push({ name: job.company, logo: job.logo });
    }
  }
  for (const d of profile.education.degrees) {
    if (!seen.has(d.school)) {
      seen.add(d.school);
      list.push({ name: d.school, logo: d.logo });
    }
  }
  return list;
})();

/**
 * A quiet credit roll: each organisation's mark, keyed out of its white tile and
 * etched in the same ink as the chip lids. No boxes, no labels; hover lights a mark.
 */
export function WorkedAt() {
  return (
    <Reveal>
      <div className="py-8">
        <p className="eyebrow mb-6 text-center">worked at · studied at</p>
        <div className="ap-credits relative overflow-hidden">
          <Marquee pauseOnHover className="[--duration:40s] [--gap:3.5rem] py-1">
            {ORGS.map((o) => {
              const m = o.logo ? MARKS[o.logo] : undefined;
              if (!m) {
                return (
                  <span key={o.name} className="ap-credit-txt">
                    {o.name}
                  </span>
                );
              }
              // wordmarks sit lower so their optical weight matches the crests
              const h = m.ar > 2.2 ? 26 : 42;
              return (
                <span
                  key={o.name}
                  role="img"
                  aria-label={o.name}
                  title={o.name}
                  className="ap-credit"
                  style={{
                    width: `${Math.min(m.ar * h, 150)}px`,
                    height: `${h}px`,
                    WebkitMaskImage: `url(${m.src})`,
                    maskImage: `url(${m.src})`,
                  }}
                />
              );
            })}
          </Marquee>
        </div>
      </div>
    </Reveal>
  );
}

import { profile } from "@/data/profile";
import { DeterminismFigure } from "./determinism-figure";

export function Hero() {
  const { hero, glance } = profile;
  return (
    <section aria-labelledby="hero-title" className="page pb-16 pt-10 sm:pt-16 lg:pb-24">
      <div className="grid grid-cols-12 gap-x-6 gap-y-12">
        <div className="col-span-12 lg:col-span-9">
          <p className="label rise">
            <span className="text-ink">{profile.name}</span> · Senior Software Engineer, AMD · Toronto
          </p>
          <h1 id="hero-title" className="display-1 rise mt-6 max-w-[13ch] sm:mt-8" style={{ animationDelay: "80ms" }}>
            <span className="sr-only">{profile.name}: </span>
            {hero.lead} {hero.emphasis}
          </h1>
        </div>

        {/* the 20-second version, for anyone in a hurry */}
        <dl className="rise order-last col-span-12 grid grid-cols-2 self-end border-t border-ink sm:grid-cols-4 lg:order-none lg:col-span-3 lg:grid-cols-1" style={{ animationDelay: "320ms" }}>
          {glance.map((g, i) => (
            <div key={g.label} className={`border-b border-rule py-4 ${i % 2 ? "pl-4 sm:pl-0" : "pr-4 sm:pr-0"} sm:pr-4 lg:pr-0`}>
              <dt className="label">{g.label}</dt>
              <dd className="mt-2 text-[15px] leading-snug text-ink">{g.value}</dd>
              <dd className="mt-0.5 text-sm text-ink-3">{g.where}</dd>
            </div>
          ))}
        </dl>

        <div className="rise col-span-12 lg:col-span-5" style={{ animationDelay: "200ms" }}>
          <p className="lede max-w-prose">{hero.intro}</p>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
            <li>
              <a href="#work" className="group link inline-flex min-h-11 items-center gap-2">
                Selected work <span className="arrow arrow-down" aria-hidden>↓</span>
              </a>
            </li>
            <li>
              <a href={profile.resumeUrl} target="_blank" rel="noopener noreferrer" className="group link inline-flex min-h-11 items-center gap-2">
                Résumé, PDF <span className="arrow" aria-hidden>↗</span>
              </a>
            </li>
            <li>
              <a href="#contact" className="group link inline-flex min-h-11 items-center gap-2">
                Get in touch <span className="arrow arrow-right" aria-hidden>→</span>
              </a>
            </li>
          </ul>
        </div>

        <DeterminismFigure className="rise col-span-12 lg:col-span-6 lg:col-start-7" />
      </div>
    </section>
  );
}

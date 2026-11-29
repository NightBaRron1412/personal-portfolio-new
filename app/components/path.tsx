import Image from "next/image";
import { profile, roleKey } from "@/data/profile";
import { SectionHead } from "./section-head";

const byKey = new Map(profile.experience.map((e) => [roleKey(e), e]));

export function Path() {
  return (
    <section id="path" aria-labelledby="path-title" className="page py-16 lg:py-24">
      <SectionHead
        id="path"
        index="03"
        title="The path, in six chapters"
        aside={
          <p className="text-[15px] leading-relaxed">
            From a robotics bench in Egypt to GPU drivers in Canada. In a hurry?{" "}
            <a href={profile.resumeUrl} target="_blank" rel="noopener noreferrer" className="link">
              The résumé
            </a>{" "}
            has the same facts on one page.
          </p>
        }
      />

      <ol className="mt-16 lg:mt-24">
        {profile.chapters.map((c) => {
          const photo = "photo" in c ? c.photo : undefined;
          return (
            <li key={c.numeral} className="grid grid-cols-12 gap-x-6 border-t border-rule py-12 first:border-t-0 lg:py-16">
              {/* marker: sticks while the chapter scrolls by on desktop */}
              <div className="col-span-12 mb-6 md:col-span-3 md:mb-0">
                <div className="md:sticky md:top-24">
                  <p className="font-serif text-6xl leading-none text-ink-3 lg:text-7xl" aria-hidden>
                    {c.numeral}
                  </p>
                  <p className="label mt-4 text-ink">{c.years}</p>
                  <p className="label mt-1">{c.place}</p>
                </div>
              </div>

              <div className={`col-span-12 md:col-span-9 ${photo ? "lg:col-span-5" : "lg:col-span-6"}`}>
                <h3 className="display-3">
                  <span className="sr-only">Chapter {c.numeral}: </span>
                  {c.title}
                </h3>
                {c.body.map((para) => (
                  <p key={para.slice(0, 24)} className="mt-5 text-[17px] leading-relaxed text-ink-2">
                    {para}
                  </p>
                ))}

                <ul className="mt-8 border-t border-ink" aria-label={`Roles in chapter ${c.numeral}`}>
                  {c.roles.map((k) => {
                    const e = byKey.get(k)!;
                    return (
                      <li key={k} className="border-b border-rule">
                        <details className="group">
                          <summary className="flex min-h-14 cursor-pointer items-baseline justify-between gap-4 py-4">
                            <span>
                              <span className="text-[15px] font-medium text-ink">{e.role}</span>
                              <span className="text-[15px] text-ink-2">, {e.company.replace("Critlab at ", "CritLab, ")}</span>
                            </span>
                            <span className="label flex shrink-0 items-center gap-3 whitespace-nowrap">
                              <span className="hidden sm:inline">{e.dates}</span>
                              <span className="text-base leading-none text-ink transition-transform duration-200 group-open:rotate-45" aria-hidden>
                                +
                              </span>
                            </span>
                          </summary>
                          <div className="pb-5 pr-2">
                            <p className="label sm:hidden">{e.dates}</p>
                            <p className="label mt-1">{e.location}</p>
                            <ul className="mt-3 space-y-1.5 text-[15px] leading-relaxed text-ink-2">
                              {e.bullets.map((b) => (
                                <li key={b} className="relative pl-4 before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-2 before:bg-ink-3">
                                  {b}
                                </li>
                              ))}
                            </ul>
                            <p className="mt-3 text-sm text-ink-3">{e.tech.join(" · ")}</p>
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {photo ? (
                <figure className="col-span-12 mt-12 md:col-span-9 md:col-start-4 lg:col-span-4 lg:col-start-9 lg:mt-0">
                  <div className="relative aspect-[4/5] overflow-hidden bg-paper-2">
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      sizes="(min-width: 1024px) 30vw, (min-width: 768px) 70vw, 100vw"
                      className="object-cover object-[50%_45%] grayscale-[35%] transition-[filter] duration-700 hover:grayscale-0"
                    />
                  </div>
                  <figcaption className="label mt-3">
                    <span className="text-ink">Fig. 3</span> &nbsp;Kingston, Ontario, a long way from Mansoura
                  </figcaption>
                </figure>
              ) : null}
            </li>
          );
        })}
      </ol>

      <Skills />
    </section>
  );
}

/** Plain-text vocabulary: searchable, scannable, no percentage bars. */
function Skills() {
  return (
    <div className="grid grid-cols-12 gap-x-6 border-t border-ink pt-6">
      <h3 className="label col-span-12 mb-6 text-ink md:col-span-3">Working vocabulary</h3>
      <dl className="col-span-12 grid gap-x-6 gap-y-6 sm:grid-cols-2 md:col-span-9 lg:grid-cols-3">
        {Object.entries(profile.skills).map(([k, list]) => (
          <div key={k}>
            <dt className="label mb-2">{k}</dt>
            <dd className="text-[15px] leading-relaxed text-ink">{list.join(", ")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

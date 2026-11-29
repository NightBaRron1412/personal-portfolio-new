import Link from "next/link";
import { profile, type Project } from "@/data/profile";
import { SectionHead } from "./section-head";
import { PipelineFigure } from "./pipeline-figure";

export const splitTitle = (t: string) => {
  const [name, ...rest] = t.split(": ");
  return { name, sub: rest.join(": ") };
};

function Meta({ p }: { p: Project }) {
  return (
    <p className="label">
      {p.years} · {p.org} · {p.role}
    </p>
  );
}

function CaseLink({ p }: { p: Project }) {
  return (
    <Link href={`/work/${p.slug}`} className="group link inline-flex min-h-11 items-center gap-2 text-[15px]">
      Read the case study <span className="sr-only">: {splitTitle(p.title).name}</span>
      <span className="arrow arrow-right" aria-hidden>→</span>
    </Link>
  );
}

function RepoLink({ p }: { p: Project }) {
  if (!p.repo) return null;
  return (
    <a href={p.repo} target="_blank" rel="noopener noreferrer" className="group link inline-flex min-h-11 items-center gap-2 text-[15px]" aria-label={`Repository: ${splitTitle(p.title).name} on GitHub`}>
      Repository <span className="arrow" aria-hidden>↗</span>
    </a>
  );
}

export function Work() {
  const [optverse, deepparse, vehiplus] = profile.projects;
  const o = splitTitle(optverse.title);
  const d = splitTitle(deepparse.title);
  const v = splitTitle(vehiplus.title);

  return (
    <section id="work" aria-labelledby="work-title" className="page py-16 lg:py-24">
      <SectionHead
        id="work"
        index="01"
        title="Selected work"
        aside={<p className="text-[15px] leading-relaxed">Three projects, three layers of the stack, one recurring problem: getting the same answer twice.</p>}
      />

      {/* 01: flagship, full width, three-column argument */}
      <div>
        <article className="mt-16 grid grid-cols-12 gap-x-6 lg:mt-24" aria-labelledby="p-optverse">
          <p className="label col-span-12 md:col-span-3">01</p>
          <div className="col-span-12 md:col-span-9">
            <Meta p={optverse} />
            <h3 id="p-optverse" className="display-2 mt-3">
              {o.name}
              <span className="mt-2 block font-sans text-lg tracking-normal text-ink-2 sm:text-xl">{o.sub}</span>
            </h3>
            <p className="lede mt-6 max-w-[44rem] text-ink">{optverse.description}</p>
            <div className="mt-10 grid gap-8 border-t border-rule pt-6 lg:grid-cols-3">
              {(["problem", "approach", "results"] as const).map((k) => (
                <div key={k}>
                  <p className="label mb-2">{{ problem: "Problem", approach: "Approach", results: "Outcome" }[k]}</p>
                  <p className="text-[15px] leading-relaxed text-ink-2">{optverse.details[k]}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-x-6">
              <CaseLink p={optverse} />
              <a href="#hero-title" className="group link inline-flex min-h-11 items-center gap-2 text-[15px]">
                See it happen in Fig. 1 <span className="arrow" aria-hidden>↑</span>
              </a>
            </div>
          </div>
        </article>
      </div>

      {/* 02: research project, text left, figure right */}
      <div>
        <article className="mt-24 grid grid-cols-12 gap-x-6 gap-y-12 lg:mt-32" aria-labelledby="p-deepparse">
          <p className="label col-span-12 md:col-span-3">02</p>
          <div className="col-span-12 md:col-span-9 lg:col-span-4">
            <Meta p={deepparse} />
            <h3 id="p-deepparse" className="display-2 mt-3">
              {d.name}
              <span className="mt-2 block font-sans text-lg tracking-normal text-ink-2">{d.sub}</span>
            </h3>
            <p className="mt-6 text-[17px] leading-relaxed text-ink">{deepparse.description}</p>
            <p className="mt-5 border-l-2 border-signal pl-4 text-[15px] text-ink">
              Accepted at EASE 2026, Glasgow. Also my master&rsquo;s thesis.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-6">
              <CaseLink p={deepparse} />
              <RepoLink p={deepparse} />
            </div>
          </div>
          <div className="col-span-12 md:col-span-9 md:col-start-4 lg:col-span-5 lg:col-start-8">
            <PipelineFigure />
          </div>
        </article>
      </div>

      {/* 03: compact */}
      <div>
        <article className="mt-24 grid grid-cols-12 gap-x-6 lg:mt-32" aria-labelledby="p-vehiplus">
          <p className="label col-span-12 md:col-span-3">03</p>
          <div className="col-span-12 grid gap-x-6 border-t border-rule pt-6 md:col-span-9 lg:grid-cols-9">
            <div className="lg:col-span-4">
              <Meta p={vehiplus} />
              <h3 id="p-vehiplus" className="display-3 mt-3">
                {v.name}
                <span className="mt-2 block font-sans text-base tracking-normal text-ink-2">{v.sub}</span>
              </h3>
            </div>
            <div className="mt-5 lg:col-span-5 lg:mt-0">
              <p className="text-[15px] leading-relaxed text-ink-2">{vehiplus.description}</p>
              <div className="mt-3 flex flex-wrap gap-x-6">
                <CaseLink p={vehiplus} />
                <RepoLink p={vehiplus} />
              </div>
            </div>
          </div>
        </article>
      </div>

      <Archive />
    </section>
  );
}

/** Everything else, as a ruled index rather than a wall of cards. */
function Archive() {
  return (
    <div className="mt-28 grid grid-cols-12 gap-x-6 lg:mt-36">
      <div className="col-span-12 md:col-span-3">
        <h3 className="label text-ink">Also built</h3>
        <p className="mt-3 max-w-[16rem] pb-8 text-sm leading-relaxed text-ink-3">
          Products and tools for my own life, plus a few pieces of coursework worth keeping.
        </p>
      </div>
      <ul className="col-span-12 border-t border-ink md:col-span-9">
        {profile.otherProjects.map((p) => (
          <li key={p.title} className="grid gap-x-6 gap-y-2 border-b border-rule py-5 lg:grid-cols-9">
            <div className="lg:col-span-3">
              <h4 className="font-serif text-2xl leading-tight">
                {p.title}
              </h4>
              <p className="label mt-1">{p.category}</p>
            </div>
            <p className="text-[15px] leading-relaxed text-ink-2 lg:col-span-4">
              {p.description}
              <span className="mt-2 block text-sm text-ink-3">{p.tech.join(" · ")}</span>
            </p>
            <div className="flex gap-x-5 text-sm lg:col-span-2 lg:flex-col lg:items-end lg:text-right">
              {p.demo ? (
                <a href={p.demo} target="_blank" rel="noopener noreferrer" className="group link inline-flex min-h-11 items-center gap-1 lg:min-h-0 lg:py-1">
                  {p.demo.includes("/releases") ? "Download" : "Live"} <span className="arrow" aria-hidden>↗</span>
                  <span className="sr-only">: {p.title}</span>
                </a>
              ) : null}
              <a href={p.repo} target="_blank" rel="noopener noreferrer" className="group link inline-flex min-h-11 items-center gap-1 lg:min-h-0 lg:py-1">
                Code <span className="arrow" aria-hidden>↗</span>
                <span className="sr-only">: {p.title}</span>
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

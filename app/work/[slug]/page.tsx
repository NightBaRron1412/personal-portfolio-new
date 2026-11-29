import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next/types";
import { profile, getProject } from "@/data/profile";
import { splitTitle } from "../../components/work";
import { DeterminismFigure } from "../../components/determinism-figure";
import { PipelineFigure } from "../../components/pipeline-figure";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return profile.projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProject((await params).slug);
  if (!p) return {};
  const { name } = splitTitle(p.title);
  return {
    title: `${name}: ${p.kicker}`,
    description: p.description,
    alternates: { canonical: `/work/${p.slug}` },
    openGraph: {
      type: "article",
      title: `${name}: ${p.kicker}`,
      description: p.description,
      url: `/work/${p.slug}`,
      images: [{ url: `/og/${p.slug}.png`, width: 1200, height: 630, alt: `${name}: ${p.kicker}` }]
    },
    twitter: { card: "summary_large_image", images: [`/og/${p.slug}.png`] }
  };
}

const SECTIONS = [
  ["problem", "The problem"],
  ["why", "Why it mattered"],
  ["approach", "Approach"],
  ["results", "Outcome"]
] as const;

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();
  const i = profile.projects.indexOf(p);
  const next = profile.projects[(i + 1) % profile.projects.length];
  const { name, sub } = splitTitle(p.title);
  const pub = slug === "deepparse" ? profile.research.publications[0] : null;

  return (
    <article className="page pb-24 pt-12 sm:pt-20">
      <nav aria-label="Breadcrumb" className="label">
        <Link href="/#work" className="hover:text-ink">
          Selected work
        </Link>{" "}
        / <span className="text-ink">0{i + 1}</span>
      </nav>

      <header className="mt-8 grid grid-cols-12 gap-x-6">
        <div className="col-span-12 lg:col-span-10">
          <h1 className="display-1 rise">{name}</h1>
          <p className="rise mt-4 font-sans text-xl text-ink-2 sm:text-2xl" style={{ animationDelay: "80ms" }}>
            {sub}
          </p>
        </div>
      </header>

      <div className="mt-16 grid grid-cols-12 gap-x-6 gap-y-12 border-t border-ink pt-8">
        <aside className="col-span-12 md:col-span-3">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:sticky md:top-24 md:grid-cols-1">
            <div>
              <dt className="label">Role</dt>
              <dd className="mt-1 text-[15px]">{p.role}</dd>
            </div>
            <div>
              <dt className="label">Where</dt>
              <dd className="mt-1 text-[15px]">{p.org}</dd>
            </div>
            <div>
              <dt className="label">When</dt>
              <dd className="mt-1 text-[15px]">{p.years}</dd>
            </div>
            <div>
              <dt className="label">Stack</dt>
              <dd className="mt-1 text-[15px] leading-relaxed">{p.tech.join(", ")}</dd>
            </div>
            {p.links.length ? (
              <div className="col-span-2 md:col-span-1">
                <dt className="label">Links</dt>
                {p.links.map((l) => (
                  <dd key={l.href}>
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="group link inline-flex min-h-10 items-center gap-1 text-[15px]">
                      {l.label} <span className="arrow" aria-hidden>↗</span>
                    </a>
                  </dd>
                ))}
              </div>
            ) : null}
          </dl>
        </aside>

        <div className="col-span-12 md:col-span-9 lg:col-span-6">
          <p className="font-serif text-[1.875rem] leading-tight sm:text-4xl">{p.kicker}</p>
          <p className="lede mt-6 text-ink">{p.description}</p>

          {SECTIONS.map(([k, label], n) => (
            <section key={k} className="mt-14" aria-labelledby={`s-${k}`}>
              <h2 id={`s-${k}`} className="label text-ink">
                {String(n + 1).padStart(2, "0")} &nbsp;{label}
              </h2>
              <p className="mt-3 text-[17px] leading-[1.65] text-ink-2">{p.details[k]}</p>
              {k === "problem" && slug === "optverse" ? <DeterminismFigure className="mt-10" /> : null}
              {k === "approach" && slug === "deepparse" ? (
                <div className="mt-10">
                  <PipelineFigure figure="Fig. 1" />
                </div>
              ) : null}
            </section>
          ))}

          {slug === "optverse" ? (
            <p className="mt-14 border-l-2 border-rule pl-4 text-sm leading-relaxed text-ink-3">
              OptVerse is proprietary Huawei software; this page describes the problem and approach at a high level, without
              internal details.
            </p>
          ) : null}

          {pub ? (
            <section className="mt-14 border-t border-ink pt-5" aria-labelledby="s-cite">
              <h2 id="s-cite" className="label text-ink">
                Cite
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
                {pub.authors}. <span className="italic">{pub.title}</span>. {pub.venue}, {pub.year}. {pub.status}.
              </p>
              <pre tabIndex={0} className="mt-4 overflow-x-auto bg-paper-2 p-4 font-mono text-[12px] leading-relaxed text-ink-2">{pub.bibtex}</pre>
            </section>
          ) : null}
        </div>
      </div>

      <nav aria-label="More work" className="mt-24 border-t border-ink pt-6">
        <p className="label">Next</p>
        <Link href={`/work/${next.slug}`} className="group mt-3 inline-flex items-baseline gap-4">
          <span className="display-2 transition-colors group-hover:text-signal">{splitTitle(next.title).name}</span>
          <span className="arrow arrow-right text-2xl" aria-hidden>
            →
          </span>
        </Link>
        <p className="mt-2 text-ink-2">{next.kicker}</p>
      </nav>
    </article>
  );
}

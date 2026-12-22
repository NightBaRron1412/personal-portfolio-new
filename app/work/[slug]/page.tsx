import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Github } from "lucide-react";
import { caseStudies, commitUrl, getCaseStudy, type CaseStudy } from "@/lib/work";
import { BrandMark } from "@/components/brand-mark";
import { PillLink } from "@/components/ds/pill-link";
import { PatchDiff } from "@/components/aperture/patch-diff";
import { ProjectSpecimen } from "@/components/aperture/specimens";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return caseStudies.map((c) => ({ slug: c.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const c = getCaseStudy(slug);
  if (!c) return {};
  const title = `${c.title.split(":")[0]} | Amir Shetaia`;
  return {
    title,
    description: c.description,
    alternates: { canonical: `/work/${c.slug}` },
    openGraph: { type: "article", title, description: c.description, url: `/work/${c.slug}` },
    twitter: { card: "summary_large_image", title, description: c.description },
  };
}

const STEPS = [
  { key: "problem", label: "The problem" },
  { key: "approach", label: "The approach" },
  { key: "results", label: "The result" },
] as const;

/** The patch's route, one release per row on a single rail. */
function Releases({ items }: { items: NonNullable<CaseStudy["releases"]> }) {
  return (
    <ol className="mt-8 border-l border-ember-line">
      {items.map((r) => (
        <li
          key={r.date}
          className="relative grid gap-x-6 gap-y-0.5 pb-7 pl-6 last:pb-0 sm:grid-cols-[8rem_minmax(0,1fr)] sm:pl-8"
        >
          <span aria-hidden className="absolute top-[0.45rem] -left-[4.5px] size-2 rounded-[2px] bg-ember" />
          <span className="font-mono text-[13px] leading-6 text-ink-muted">{r.date}</span>
          <span>
            <span className="block font-headline text-[19px] leading-6 font-bold tracking-[-0.015em]">
              {r.title}
            </span>
            <span className="mt-1 block font-body text-[15px] text-ink-muted">{r.note}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export default async function CaseStudyPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const c = getCaseStudy(slug);
  if (!c) notFound();
  const i = caseStudies.indexOf(c);
  const next = caseStudies[(i + 1) % caseStudies.length];
  const [name, subtitle] = c.title.split(":");

  return (
    <main id="content" className="relative min-h-screen bg-obsidian text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <Link href="/" className="group inline-flex min-h-11 items-center gap-2.5">
          <BrandMark className="h-7 w-7 transition-transform duration-700 ease-spring group-hover:-rotate-[6deg]" />
          <span className="font-mono text-sm text-ink">
            amir<span className="text-ink-faint">.</span>shetaia
          </span>
        </Link>
        <Link
          href="/#work"
          className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-hairline px-4 font-body text-[14px] font-semibold text-ink-muted transition-colors hover:border-hairline-strong hover:text-ink"
        >
          <ArrowLeft className="size-4" /> All work
        </Link>
      </header>

      <article className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <div className="pt-10 sm:pt-16">
          <p className="font-mono text-[12.5px] text-ink-faint">
            <span className="text-ember-text">Case study {i + 1}</span> · {c.role}
          </p>
          <h1 className="mt-4 font-headline text-[clamp(2.6rem,7vw,5.6rem)] leading-[0.98] font-bold tracking-[-0.035em]">
            {name}
          </h1>
          {subtitle ? (
            <p className="mt-3 font-headline text-[clamp(1.2rem,2.4vw,1.9rem)] leading-tight font-semibold tracking-[-0.015em] text-ink-muted">
              {subtitle.trim()}
            </p>
          ) : null}
          <p className="mt-8 max-w-[60ch] font-body text-[18px] leading-relaxed text-ink-muted">{c.description}</p>
        </div>

        <ProjectSpecimen kind={c.specimen} className="mt-12 w-full lg:px-16 lg:py-12" />

        <dl className="mt-10 grid grid-cols-1 gap-6 border-y border-hairline py-8 sm:grid-cols-3">
          {c.metrics.map((m) => (
            <div key={m.label}>
              <dt className="sr-only">{m.label}</dt>
              <dd className="font-headline text-[clamp(1.8rem,3.4vw,2.8rem)] leading-none font-bold tracking-[-0.03em] text-ember-text">
                {m.value}
              </dd>
              <dd className="mt-2 font-body text-[15px] text-ink-muted">{m.label}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-16 space-y-14 sm:mt-20">
          {STEPS.map((s) => (
            <section key={s.key} className="grid gap-4 lg:grid-cols-12 lg:gap-12">
              <h2 className="font-headline text-[clamp(1.5rem,2.6vw,2.1rem)] leading-tight font-bold tracking-[-0.02em] lg:col-span-4">
                {s.label}
              </h2>
              <div className="min-w-0 lg:col-span-8">
                <p className="max-w-[62ch] font-body text-[18px] leading-relaxed text-ink-muted">
                  {c.details[s.key]}
                </p>
                {s.key === "approach" && c.patches ? (
                  <div className="mt-8">
                    <PatchDiff patch={c.patches[0]} />
                  </div>
                ) : null}
                {s.key === "results" && c.releases ? <Releases items={c.releases} /> : null}
              </div>
            </section>
          ))}
          {c.patches?.map((p) =>
            p.story ? (
              <section key={p.commit} className="grid gap-4 lg:grid-cols-12 lg:gap-12">
                <h2 className="font-headline text-[clamp(1.5rem,2.6vw,2.1rem)] leading-tight font-bold tracking-[-0.02em] lg:col-span-4">
                  {p.story.heading}
                </h2>
                <div className="min-w-0 lg:col-span-8">
                  <p className="max-w-[62ch] font-body text-[18px] leading-relaxed text-ink-muted">
                    {p.story.body}
                  </p>
                  <div className="mt-8">
                    <PatchDiff patch={p} />
                  </div>
                </div>
              </section>
            ) : null
          )}
          {c.patches ? (
            <section className="grid gap-4 lg:grid-cols-12 lg:gap-12">
              <h2 className="font-headline text-[clamp(1.5rem,2.6vw,2.1rem)] leading-tight font-bold tracking-[-0.02em] lg:col-span-4">
                The merged code
              </h2>
              <ul className="border-t border-hairline lg:col-span-8">
                {c.patches.map((p) => (
                  <li key={p.commit} className="border-b border-hairline">
                    <a
                      href={commitUrl(p.commit)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-11 items-start justify-between gap-4 py-4 font-body text-[16px] leading-snug text-ink hover:text-ember-text"
                    >
                      <span className="min-w-0">
                        {p.subject}
                        <span className="mt-1 block font-mono text-[12.5px] text-ink-muted">
                          git.kernel.org · {p.commit.slice(0, 12)}
                        </span>
                      </span>
                      <ArrowUpRight aria-hidden className="mt-0.5 size-4 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section className="grid gap-4 lg:grid-cols-12 lg:gap-12">
            <h2 className="font-headline text-[clamp(1.5rem,2.6vw,2.1rem)] leading-tight font-bold tracking-[-0.02em] lg:col-span-4">
              Built with
            </h2>
            <ul className="flex flex-wrap gap-2 lg:col-span-8">
              {c.tech.map((t) => (
                <li key={t} className="rounded-md border border-hairline bg-shell px-3 py-1.5 font-mono text-[13px] text-ink-muted">
                  {t}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="mt-16 flex flex-wrap gap-3">
          {c.repo ? (
            <PillLink href={c.repo} label="Read the code" meta="GitHub" variant="secondary" icon={<Github className="size-4" />} />
          ) : null}
          <PillLink href={`/work/${next.slug}`} label={`Next: ${next.title.split(":")[0]}`} variant="primary" />
        </div>
      </article>
    </main>
  );
}

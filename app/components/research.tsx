import { profile } from "@/data/profile";
import { SectionHead } from "./section-head";
import { CopyButton } from "./copy-button";

export function Research() {
  const r = profile.research;
  return (
    <section id="research" aria-labelledby="research-title" className="page py-16 lg:py-24">
      <SectionHead id="research" index="02" title="Research" />

      <div className="mt-14 grid grid-cols-12 gap-x-6 gap-y-16">
        <div className="col-span-12 md:col-span-9 md:col-start-4 lg:col-span-5 lg:col-start-4">
          <p className="font-serif text-[1.75rem] leading-[1.2] sm:text-[2.125rem]">
            Can you use a language model&rsquo;s judgment without inheriting its randomness?
          </p>
          <p className="mt-6 text-[17px] leading-relaxed text-ink-2">
            That question drove my master&rsquo;s at Queen&rsquo;s University, in{" "}
            <a href={r.lab.url} target="_blank" rel="noopener noreferrer" className="link">
              CritLab
            </a>
            , the safety-critical software lab, working with {r.collaborator}. In safety-critical work, a tool that gives
            a different answer on each run is hard to trust, let alone certify. My answer, DeepParse, keeps the model out of
            the loop at run time: it writes the rules once, and everything after that is ordinary, repeatable code.
          </p>

          <dl className="mt-10 grid gap-8 border-t border-rule pt-6 sm:grid-cols-2">
            <div>
              <dt className="label mb-3">Interests</dt>
              {r.interests.map((i) => (
                <dd key={i} className="py-1 text-[15px] text-ink">
                  {i}
                </dd>
              ))}
            </div>
            <div>
              <dt className="label mb-3">Teaching</dt>
              {r.teaching.map((t) => (
                <dd key={t.code} className="pb-3 text-[15px] leading-snug text-ink">
                  {t.code}, {t.name}
                  <span className="mt-0.5 block text-sm text-ink-3">{t.note}</span>
                </dd>
              ))}
            </div>
          </dl>
        </div>

        <div className="col-span-12 md:col-span-9 md:col-start-4 lg:col-span-4 lg:col-start-9">
          <h3 className="label text-ink">Publications</h3>
          <ol className="mt-4 border-t border-ink">
            {r.publications.map((p) => (
              <li key={p.title} className="border-b border-rule py-5">
                <p className="label">
                  {p.year} · {p.status}
                </p>
                <p className="mt-2 font-serif text-xl leading-snug">
                  <a href={p.href} target="_blank" rel="noopener noreferrer" className="link">
                    {p.title}
                  </a>
                </p>
                <p className="mt-2 text-sm text-ink-2">{p.authors}</p>
                <p className="text-sm text-ink-3">{p.venue}</p>
                {p.bibtex ? (
                  <details className="group mt-2">
                    <summary className="label inline-flex min-h-11 cursor-pointer items-center gap-2 text-ink hover:text-signal">
                      BibTeX <span className="transition-transform group-open:rotate-45" aria-hidden>+</span>
                    </summary>
                    <pre tabIndex={0} className="mt-1 overflow-x-auto bg-paper-2 p-3 font-mono text-[12px] leading-relaxed text-ink-2">{p.bibtex}</pre>
                    <CopyButton text={p.bibtex} label="Copy BibTeX" />
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm leading-relaxed text-ink-3">
            The fine-tuned adapter is on{" "}
            <a href="https://huggingface.co/NightBaRron1412/deepparse-r1-8b" target="_blank" rel="noopener noreferrer" className="link text-ink-2">
              Hugging Face
            </a>
            ; code, tests and reproduction scripts are on{" "}
            <a href="https://github.com/NightBaRron1412/DeepParse" target="_blank" rel="noopener noreferrer" className="link text-ink-2">
              GitHub
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}

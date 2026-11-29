import { profile } from "@/data/profile";

/** An inverted band: the one place the page changes colour, for the one result that deserves it. */
export function Recognition() {
  const { feature, ledger } = profile.recognition;
  return (
    <section id="recognition" aria-labelledby="recognition-title" className="band bg-paper text-ink">
      <div className="page py-16 lg:py-24">
        <div className="grid grid-cols-12 gap-x-6 border-t border-ink pt-5">
          <p className="label col-span-12 mb-10 text-ink md:col-span-3 md:mb-0">§04 &nbsp;Recognition</p>

          <div className="col-span-12 md:col-span-9 lg:col-span-6">
            <p className="label">
              {feature.place} · {feature.year}
            </p>
            <h2 id="recognition-title" className="display-1 mt-4">
              {feature.result.split(",")[0]},
              <span className="block">{feature.result.split(",")[1]?.trim()}</span>
            </h2>
            <p className="mt-6 text-xl text-ink">
              {feature.title}, {feature.track}
            </p>
            <p className="mt-4 max-w-prose text-[17px] leading-relaxed text-ink-2">{feature.context}</p>
          </div>

          <div className="col-span-12 mt-16 md:col-span-9 md:col-start-4 lg:col-span-3 lg:col-start-10 lg:mt-0">
            <h3 className="label text-ink">Also on the record</h3>
            <ol className="mt-4 border-t border-ink">
              {ledger.map((l) => (
                <li key={l.title} className="border-b border-rule py-4">
                  <p className="label">{l.year}</p>
                  <p className="mt-1 text-[15px] font-medium leading-snug text-ink">{l.title}</p>
                  <p className="mt-1 text-sm leading-snug text-ink-2">{l.note}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

import type { ReactNode } from "react";

/**
 * Chapter heading: a mono index in the margin, a serif title, an optional aside.
 * The index column lines up with the page grid so every section starts on the same rail.
 */
export function SectionHead({ index, title, aside, id }: { index: string; title: ReactNode; aside?: ReactNode; id: string }) {
  return (
    <div className="grid grid-cols-12 gap-x-6 border-t border-ink pt-5">
      <p className="label col-span-12 mb-6 md:col-span-3 md:mb-0" aria-hidden>
        <span className="text-ink">§{index}</span>
      </p>
      <h2 id={`${id}-title`} className="display-2 col-span-12 md:col-span-9 lg:col-span-6">
        {title}
      </h2>
      {aside ? <div className="col-span-12 mt-6 text-ink-2 md:col-span-9 md:col-start-4 lg:col-span-3 lg:mt-2">{aside}</div> : null}
    </div>
  );
}

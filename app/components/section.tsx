"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";
import { DecoderText } from "./decoder-text";

type SectionProps = {
  id: string;
  index: string;
  title: string;
  /** short mono label shown at the far right of the header rule */
  meta?: string;
  /** narrative one-liner shown under the header */
  lead?: string;
  children: ReactNode;
  className?: string;
};

/**
 * Numbered "datasheet" section: a mono index, a display title, a hairline rule,
 * and an optional narrative lead-in that gives the section a storytelling voice.
 */
/**
 * Debug aid for finding what crashes a phone: `?cut=experience,games` leaves
 * those sections' content out after load. Harmless without the parameter.
 */
function useCut(id: string) {
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const list = new URLSearchParams(window.location.search).get("cut");
    if (list?.split(",").includes(id)) setCut(true);
  }, [id]);
  return cut;
}

export function Section({ id, index, title, meta, lead, children, className }: SectionProps) {
  const cut = useCut(id);
  return (
    <section id={id} className={cn("py-10 sm:py-20 lg:py-24", className)}>
      {/* section separator — a faint fading rule for rhythm between sections */}
      <div
        aria-hidden
        className="mb-8 h-px w-full bg-linear-to-r from-transparent via-border-strong/60 to-transparent sm:mb-16"
      />
      {/* jumps land here (see anchorFor): html scroll-padding clears the fixed nav, scroll-mt adds a little air */}
      <div data-section-head className="scroll-mt-4">
        <Reveal>
          <div className="mb-6 flex items-center gap-4">
            <span className="flex shrink-0 items-center gap-2">
              <span aria-hidden className="h-2 w-2 rounded-[1px] bg-accent" />
              <span className="eyebrow num text-accent">{index}</span>
            </span>
            <h2 className="min-w-0 text-text-primary">
              <DecoderText text={title} />
            </h2>
            <span aria-hidden className="h-px flex-1 gradient-rule opacity-40" />
            {meta ? <span className="eyebrow hidden shrink-0 sm:inline">{meta}</span> : null}
          </div>
          {lead ? (
            <p className="mb-10 max-w-2xl text-sm leading-relaxed text-text-secondary sm:mb-12 sm:text-base">
              {lead}
            </p>
          ) : (
            <div className="mb-10 sm:mb-12" />
          )}
        </Reveal>
      </div>
      {cut ? null : children}
    </section>
  );
}

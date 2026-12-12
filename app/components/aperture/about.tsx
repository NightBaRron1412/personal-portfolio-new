"use client";

import type { ReactNode } from "react";

import { profile } from "@/data/profile";
import { SplitHeading } from "../ds/split-heading";
import { Reveal } from "../reveal";
import { CountUp } from "../count-up";
import { ScanPortrait } from "./scan-portrait";

type Fact = { value: ReactNode; label: string; note: string };

const FACTS: Fact[] = [
  { value: "1st", label: "Huawei ICT Competition", note: "Global final, Cloud Track · Shenzhen 2024" },
  { value: <CountUp value={4.3} decimals={1} className="[font-family:inherit]" />, label: "MASc GPA, out of 4.3", note: "Queen's University" },
  { value: <CountUp value={4000} suffix="+" className="[font-family:inherit]" />, label: "People reached", note: "Talks, workshops and communities" },
  { value: <CountUp value={profile.experience.length} className="[font-family:inherit]" />, label: "Roles", note: "Systems, HPC, ML and embedded" },
];

/**
 * About: "pupil to portrait". The hero's dive ends in the black pupil, so this
 * section opens on black: a large statement rising line by line, the story in
 * two paragraphs, and a portrait that resolves out of a depth scan.
 */
export function ApAbout() {
  return (
    <div className="space-y-16 sm:space-y-24">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <SplitHeading
            as="p"
            by="lines"
            className="font-headline text-[clamp(1.6rem,2.9vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-ink"
          >
            Correctness, speed and hardware. I like problems where the answer has to be measured, not guessed.
          </SplitHeading>

          <Reveal>
            <p className="mt-8 max-w-[52ch] font-body text-[17px] leading-relaxed text-ink-muted">
              Today: Linux GPU drivers for <span className="text-ink">ROCm</span>{" "}at AMD. Before: deterministic
              solvers at Huawei, LLM research at Queen&apos;s, and years of embedded work in cars and robots.
            </p>
          </Reveal>
        </div>

        <figure className="order-first lg:order-none lg:col-span-5">
          <div className="rounded-bezel border border-hairline bg-shell p-1.5">
            <ScanPortrait
              src="/images/portrait-scan.webp"
              depth="/images/portrait-depth.png"
              poster="/images/portrait-scan-bw.webp"
              alt={`Portrait of ${profile.name}`}
              className="aspect-[3/4] w-full rounded-core"
            />
          </div>
          <figcaption className="mt-4 flex items-baseline justify-between gap-4 font-mono text-[12px] text-ink-faint">
            <span>Depth from one photo</span>
            <span>Toronto</span>
          </figcaption>
        </figure>
      </div>

      <div className="grid grid-cols-2 border-t border-hairline lg:grid-cols-4">
        {FACTS.map((f, i) => (
          <Reveal
            key={f.label}
            delay={i * 70}
            className="border-b border-hairline py-6 pr-4 odd:border-r odd:pl-0 even:pl-5 lg:border-r lg:pl-5 lg:first:pl-0 lg:last:border-r-0"
          >
            <p className="font-headline text-[clamp(2.2rem,4.4vw,3.6rem)] leading-none font-bold tracking-[-0.03em] text-ember-text">
              {f.value}
            </p>
            <p className="mt-3 font-body text-[15px] font-semibold text-ink">{f.label}</p>
            <p className="mt-1 font-body text-[13px] leading-snug text-ink-faint">{f.note}</p>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

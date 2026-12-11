"use client";

import type { ReactNode } from "react";

import { profile } from "@/data/profile";
import { SplitHeading } from "../ds/split-heading";
import { Reveal } from "../reveal";
import { CountUp } from "../count-up";
import { AsciiPortrait } from "./ascii-portrait";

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
 * two paragraphs, and a portrait that burns through from crimson ASCII.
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
            I work where correctness, performance and hardware meet, and I like it most when the answer has to be measured, not guessed.
          </SplitHeading>

          <div className="mt-10 max-w-[60ch] space-y-5 font-body text-[17px] leading-relaxed text-ink-muted">
            <Reveal>
              <p>
                Today I&apos;m at AMD, building Linux GPU drivers for the <span className="text-ink">ROCm</span> platform:
                the layer that lets machine learning and data center workloads actually reach the hardware. That
                means kernel and driver work in C and C++, shipping features for current and next-gen GPUs, and
                chasing down the hard issues customers and QA surface.
              </p>
            </Reveal>
            <Reveal delay={80}>
              <p>
                Before AMD I made large-scale optimization solvers deterministic and fast at Huawei, researched formal
                methods and LLM-assisted verification at Queen&apos;s, and spent years in embedded work across
                automotive, robotics and board bring-up. The constant is low-level systems where correctness and
                performance both have to hold.
              </p>
            </Reveal>
          </div>
        </div>

        <figure className="order-first lg:order-none lg:col-span-5">
          <div className="rounded-bezel border border-hairline bg-shell p-1.5">
            <AsciiPortrait
              src="/images/portrait-about.webp"
              alt={`${profile.name} at Queen's University`}
              className="aspect-4/5 w-full rounded-core"
            />
          </div>
          <figcaption className="mt-4 flex items-baseline justify-between gap-4 font-mono text-[12px] text-ink-faint">
            <span>Queen&apos;s University, Kingston</span>
            <span>Now in Toronto</span>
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

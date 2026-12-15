"use client";

import { profile } from "@/data/profile";
import { Reveal } from "../reveal";
import { Backtrace } from "./backtrace";
import { ScanPortrait } from "./scan-portrait";

/**
 * About: one line on today, the career as a debugger's backtrace that prints
 * as you scroll, and a portrait that resolves out of a depth scan. When the
 * trace reaches #0 the portrait's eyes turn Mangekyō.
 */
export function ApAbout() {
  return (
    <div>
      <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <Reveal>
            <p className="max-w-[46ch] font-body text-[clamp(17px,1.6vw,20px)] leading-relaxed text-ink-muted">
              Today: Linux GPU drivers for <span className="text-ink">ROCm</span> at AMD.
            </p>
          </Reveal>
          <div className="mt-6 sm:mt-8">
            <Backtrace />
          </div>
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
    </div>
  );
}

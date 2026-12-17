"use client";

import { useRef } from "react";
import { profile } from "@/data/profile";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionPreference } from "../../motion-provider";
import { useMotionGSAP } from "../ds/use-motion";
import { Reveal } from "../reveal";
import { WorkedAt } from "../worked-at";
import { Backtrace } from "./backtrace";
import { ScanPortrait } from "./scan-portrait";
import { ABOUT_TRACE, aboutAt } from "./about-story";

/**
 * About: one line on today, the career as a debugger's backtrace that prints
 * as you scroll, and a portrait that resolves out of a depth scan. When the
 * trace reaches #0 the portrait's eyes turn Mangekyō.
 *
 * On small screens the trace travels in one direction over the lower
 * part of the photograph. The eyes stay in frame throughout.
 */
export function ApAbout() {
  const { hydrated, motionEnabled } = useMotionPreference();
  const pinned = hydrated && motionEnabled;
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const stage = el?.querySelector<HTMLElement>("[data-ab-stage]");
      const reel = el?.querySelector<HTMLElement>("[data-reel]");
      if (reduced || !el || !stage || !reel) return;
      let travel = 0;
      const move = (p: number) => {
        reel.style.transform = travel ? `translate3d(0,${-travel * p}px,0)` : "";
      };
      const st = ScrollTrigger.create({
        trigger: el,
        start: aboutAt(el, ABOUT_TRACE[0]),
        end: aboutAt(el, 0.91),
        onRefresh: (self) => {
          travel = window.matchMedia("(max-width: 1023px)").matches
            ? Math.max(0, reel.offsetHeight - stage.clientHeight * 0.53)
            : 0;
          move(self.progress);
        },
        onUpdate: (self) => move(self.progress),
      });
      return () => {
        st.kill();
        reel.style.transform = "";
      };
    },
    { scope: root }
  );

  return (
    <div
      ref={root}
      data-about-runway
      data-pin={pinned ? "on" : undefined}
      className="group/ab relative data-[pin=on]:h-[365svh]"
    >
      <div className="ap-track">
        <div
          data-ab-stage
          data-dive-out
          data-portal-sel="[data-eye-portal]"
          className="group-data-[pin=on]/ab:sticky group-data-[pin=on]/ab:top-0 group-data-[pin=on]/ab:h-svh group-data-[pin=on]/ab:overflow-hidden"
        >
          <div data-ab-pan className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
            <figure className="order-first lg:order-none lg:col-start-8 lg:col-end-13 lg:row-start-1 lg:group-data-[pin=on]/ab:mx-auto lg:group-data-[pin=on]/ab:w-full lg:group-data-[pin=on]/ab:max-w-[min(100%,calc((100svh_-_260px)*0.75))]">
              <div
                data-portrait
                className="relative rounded-bezel border border-hairline bg-shell p-1.5"
              >
                {/* his left iris, where the Mangekyo wakes: the way on, into Capabilities */}
                <i
                  data-eye-portal
                  aria-hidden
                  className="pointer-events-none absolute top-[calc(6px+(100%-12px)*0.4468)] left-[calc(6px+(100%-12px)*0.5309)] aspect-square w-[3.6%] -translate-1/2 rounded-full"
                />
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
            <div data-reel-window className="lg:col-span-7 lg:row-start-1">
              <div data-reel>
                <Reveal>
                  <p className="max-w-[46ch] font-body text-[clamp(17px,1.6vw,20px)] leading-relaxed text-ink-muted">
                    Today: Linux GPU drivers for <span className="text-ink">ROCm</span> at AMD.
                  </p>
                </Reveal>
                <div className="mt-6 sm:mt-8">
                  <Backtrace />
                </div>
                <div data-credits>
                  <WorkedAt />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

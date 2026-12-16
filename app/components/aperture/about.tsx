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
 * With motion it is one pinned scene: the portrait scans first, then the
 * trace prints (on a phone, where it does not all fit, the camera tilts down
 * the scene as it prints), the credits rail runs along the bottom, and the
 * camera dives into the debugger's blinking cursor, into the silicon of
 * Capabilities (see Seams).
 */
export function ApAbout() {
  const { hydrated, motionEnabled } = useMotionPreference();
  const pinned = hydrated && motionEnabled;
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      const stage = el?.querySelector<HTMLElement>("[data-ab-stage]");
      const pan = el?.querySelector<HTMLElement>("[data-ab-pan]");
      if (reduced || !el || !stage || !pan) return;
      const move = (p: number) => {
        const over = Math.max(0, pan.offsetHeight - stage.clientHeight);
        pan.style.transform = over ? `translate3d(0, ${(-over * p).toFixed(1)}px, 0)` : "";
      };
      const st = ScrollTrigger.create({
        trigger: el,
        start: aboutAt(el, ABOUT_TRACE[0]),
        end: aboutAt(el, ABOUT_TRACE[1]),
        invalidateOnRefresh: true,
        onUpdate: (self) => move(self.progress),
        onRefresh: (self) => move(self.progress),
      });
      return () => {
        st.kill();
        pan.style.transform = "";
      };
    },
    { scope: root }
  );

  return (
    <div
      ref={root}
      data-about-runway
      data-pin={pinned ? "on" : undefined}
      className="group/ab relative data-[pin=on]:h-[300vh]"
    >
      <div
        data-ab-stage
        data-dive-out
        data-portal-sel=".ap-bt-caret"
        className="group-data-[pin=on]/ab:sticky group-data-[pin=on]/ab:top-0 group-data-[pin=on]/ab:h-svh group-data-[pin=on]/ab:overflow-hidden"
      >
        <div
          data-ab-pan
          className="group-data-[pin=on]/ab:pt-20 lg:group-data-[pin=on]/ab:grid lg:group-data-[pin=on]/ab:grid-cols-[minmax(0,1fr)] lg:group-data-[pin=on]/ab:h-svh lg:group-data-[pin=on]/ab:content-center lg:group-data-[pin=on]/ab:pt-16"
        >
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-7">
              <Reveal>
                <div data-dive-fade>
                <p className="max-w-[46ch] font-body text-[clamp(17px,1.6vw,20px)] leading-relaxed text-ink-muted">
                  Today: Linux GPU drivers for <span className="text-ink">ROCm</span> at AMD.
                </p>
                </div>
              </Reveal>
              <div className="mt-6 sm:mt-8">
                <Backtrace />
              </div>
            </div>

            <figure data-dive-fade className="order-first lg:order-none lg:col-span-5 lg:group-data-[pin=on]/ab:mx-auto lg:group-data-[pin=on]/ab:w-full lg:group-data-[pin=on]/ab:max-w-[min(100%,calc((100svh_-_260px)*0.75))]">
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
          <div data-dive-fade className="lg:group-data-[pin=on]/ab:-mb-6">
            <WorkedAt />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

/**
 * GSAP entry point for the client. Import gsap and its plugins from here so
 * registration happens exactly once and only in the browser.
 *
 * GSAP and every plugin used here are free for commercial use (GSAP 3.13+).
 */
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { EASE } from "./motion-tokens";

let registered = false;

export function registerGsap() {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(useGSAP, CustomEase, DrawSVGPlugin, Flip, ScrollTrigger, SplitText);
  // Sticky scenes use svh. Retracting mobile browser chrome changes
  // innerHeight without changing the story geometry.
  ScrollTrigger.config({ ignoreMobileResize: true });
  // Keep navigation on elapsed time on touch devices too. Otherwise a slow
  // frame stretches the iris indefinitely while the destination waits.
  gsap.ticker.lagSmoothing(0);
  CustomEase.create("spring", `M0,0 C${EASE.spring.join(",")} 1,1`);
  CustomEase.create("outExpo", `M0,0 C${EASE.outExpo.join(",")} 1,1`);
  gsap.defaults({ ease: "spring", duration: 0.72 });
  registered = true;
}

registerGsap();

export { gsap, CustomEase, DrawSVGPlugin, Flip, ScrollTrigger, SplitText, useGSAP };

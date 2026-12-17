"use client";

import type { ElementType } from "react";
import { useRef } from "react";
import { gsap, ScrollTrigger, SplitText } from "@/lib/gsap";
import { DURATION, STAGGER } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { useMotionGSAP } from "./use-motion";

type SplitHeadingProps = {
  as?: ElementType;
  children: string;
  /** chars for short display type (names), lines for sentences. */
  by?: "chars" | "words" | "lines";
  /** mount: animate on load (above the fold). scroll: when it enters view. */
  trigger?: "mount" | "scroll";
  delay?: number;
  className?: string;
};

/**
 * Heading whose characters, words or lines rise out of a mask.
 *
 * The text is real HTML in the server render, so it paints immediately and
 * screen readers get the whole string (SplitText sets aria-label on the
 * parent and hides the pieces). Reduced motion: no split, plain text.
 */
export function SplitHeading({
  as,
  children,
  by = "chars",
  trigger = "scroll",
  delay = 0,
  className,
}: SplitHeadingProps) {
  const Tag = (as ?? "h2") as ElementType;
  const ref = useRef<HTMLElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = ref.current;
      if (!el || reduced) return;

      const split = SplitText.create(el, {
        type: by === "lines" ? "lines" : `words,${by}`,
        mask: by === "lines" ? "lines" : by,
        linesClass: "ap-split-line",
        autoSplit: by === "lines",
        aria: "auto",
        onSplit(self) {
          const targets = by === "lines" ? self.lines : by === "words" ? self.words : self.chars;
          return gsap.from(targets, {
            yPercent: 110,
            duration: by === "chars" ? DURATION.reveal : DURATION.setPiece,
            ease: by === "chars" ? "spring" : "outExpo",
            stagger: by === "chars" ? STAGGER.chars : by === "words" ? STAGGER.words : STAGGER.lines,
            delay,
            scrollTrigger:
              trigger === "scroll" ? { trigger: el, start: "top 85%", once: true } : undefined,
          });
        },
      });

      return () => {
        split.revert();
        ScrollTrigger.refresh();
      };
    },
    { scope: ref, dependencies: [children, by, trigger, delay] },
  );

  return (
    <Tag ref={ref} className={cn(className)}>
      {children}
    </Tag>
  );
}

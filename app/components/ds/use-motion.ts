"use client";

import type { RefObject } from "react";
import { useMotionPreference } from "../../motion-provider";
import { useGSAP } from "@/lib/gsap";

export type MotionContext = {
  /** True when the visitor or their OS asked for reduced motion. */
  reduced: boolean;
};

/**
 * The one switch every Aperture animation goes through.
 *
 * Wraps useGSAP so that:
 * - nothing runs until MotionProvider has read the saved preference
 *   (avoids animating, then snapping back on hydration);
 * - flipping the in-site motion toggle reverts every tween and
 *   ScrollTrigger made in the callback and runs it again in the new mode;
 * - cleanup on unmount is automatic.
 *
 * In reduced mode, callers should skip pinning, scrubbing and loops, and at
 * most use short opacity fades. Content must already be readable without JS.
 */
export function useMotionGSAP(
  setup: (ctx: MotionContext) => void | (() => void),
  options: { scope?: RefObject<Element | null>; dependencies?: unknown[] } = {},
) {
  const { hydrated, motionEnabled } = useMotionPreference();
  useGSAP(
    () => {
      if (!hydrated) return;
      return setup({ reduced: !motionEnabled });
    },
    {
      scope: options.scope,
      dependencies: [hydrated, motionEnabled, ...(options.dependencies ?? [])],
      revertOnUpdate: true,
    },
  );
}

/** Convenience: current effective motion state for render-time decisions. */
export function useReducedMotion(): boolean {
  const { motionEnabled } = useMotionPreference();
  return !motionEnabled;
}

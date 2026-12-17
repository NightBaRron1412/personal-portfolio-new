"use client";

import { useSyncExternalStore } from "react";
import { useMotionPreference } from "../../motion-provider";
import { Education } from "../education";
import { Datasheet } from "./datasheet";

// the pinned datasheet needs room for a whole sheet; short screens (a phone in
// landscape) get the plain cards so every row stays reachable
const TALL = "(min-height: 640px)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(TALL);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const isTall = () => window.matchMedia(TALL).matches;

/** The datasheet when motion is on and the screen is tall enough; the plain cards otherwise. */
export function EducationSwitch() {
  const { hydrated, motionEnabled } = useMotionPreference();
  const tall = useSyncExternalStore(subscribe, isTall, () => false);
  if (!(hydrated && motionEnabled && tall)) return <Education />;
  return <Datasheet />;
}

"use client";

import { useMotionPreference } from "../../motion-provider";
import { Experience } from "../experience";
import { CircuitRun } from "./circuit-run";

/** The circuit run when motion is on; the plain timeline on the server and with reduced motion. */
export function ExperienceSwitch() {
  const { hydrated, motionEnabled } = useMotionPreference();
  return hydrated && motionEnabled ? <CircuitRun /> : <Experience />;
}

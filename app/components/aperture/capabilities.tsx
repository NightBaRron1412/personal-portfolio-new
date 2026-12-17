"use client";

import { profile } from "@/data/profile";
import { useMotionPreference } from "../../motion-provider";
import { DieStack, type DieLayer } from "./die-stack";

type SkillGroup = keyof typeof profile.skills;

type Layer = {
  group: SkillGroup;
  short: string;
  where: string;
  proof: { at: string; what: string }[];
};

/** From the metal up to the model: the order the story climbs. */
const LAYERS: Layer[] = [
  {
    group: "Firmware and Embedded",
    short: "Metal",
    where: "on the metal",
    proof: [
      { at: "AMD", what: "Linux kernel GPU drivers for ROCm" },
      { at: "Siemens EDA", what: "Bootloaders, AUTOSAR OS, Buildroot and board bring-up" },
      { at: "ATmega32-CTOS", what: "A layered MCAL and HAL driver library, from scratch" },
    ],
  },
  {
    group: "Protocols and Standards",
    short: "Wire",
    where: "on the wire",
    proof: [
      { at: "Valeo", what: "CAN and LIN integration and validation, MISRA C" },
      { at: "Valeo", what: "A Baby-LIN-II tool to record and analyze LIN signals" },
    ],
  },
  {
    group: "Languages",
    short: "Source",
    where: "in the source",
    proof: [
      { at: "AMD and Huawei", what: "Production C and C++ for drivers and solvers" },
      { at: "Valeo", what: "C#, WPF and Python for test and CI tooling" },
      { at: "Queen's University", what: "Taught C to first-year engineers" },
    ],
  },
  {
    group: "Debug and Tools",
    short: "Probe",
    where: "under the probe",
    proof: [
      { at: "AMD", what: "Root-causing kernel and driver issues from customers and QA" },
      { at: "Valeo", what: "Saleae and PicoScope analyzer support in the integration tester" },
    ],
  },
  {
    group: "System Design",
    short: "Cores",
    where: "across the cores",
    proof: [
      { at: "Huawei", what: "Deterministic OpenMP sparse Cholesky solver for OptVerse" },
      { at: "Tekomoro", what: "Perception, localization and planning for autonomous vehicles" },
    ],
  },
  {
    group: "Cloud and DevOps",
    short: "Fleet",
    where: "across the fleet",
    proof: [
      {
        at: "Huawei Cloud",
        what: "High-availability cloud systems and virtualized network functions",
      },
      { at: "Valeo", what: "CI automation for automotive test tools" },
    ],
  },
  {
    group: "AI and ML",
    short: "Model",
    where: "in the model",
    proof: [
      { at: "DeepParse", what: "Fine-tuned DeepSeek-R1 8B for log parsing, accepted at EASE 2026" },
      { at: "Queen's CritLab", what: "LLMs for formal verification and anomaly detection" },
      { at: "VehiPlus", what: "YOLOv5n object detection on a Raspberry Pi 4" },
    ],
  },
];

const DIE_LAYERS: DieLayer[] = LAYERS.map((l) => ({
  group: l.group,
  short: l.short,
  where: l.where,
  tools: profile.skills[l.group].map((s) => s.name),
  proof: l.proof,
}));

/** A single semantic index for the server and reduced motion. The die
 * provides its own navigation and copy when motion is enabled. */
export function ApCapabilities() {
  const { hydrated, motionEnabled } = useMotionPreference();
  if (hydrated && motionEnabled) return <DieStack layers={DIE_LAYERS} />;
  return (
    <ol className="divide-y divide-hairline">
      {DIE_LAYERS.map((layer, i) => (
        <li key={layer.group} className="grid gap-4 py-8 lg:grid-cols-[2fr_3fr] lg:gap-12">
          <div>
            <p className="font-mono text-xs text-ember-text">L{i + 1} · {layer.short}</p>
            <h3 className="mt-2 font-headline text-2xl font-bold tracking-tight text-ink">{layer.group}</h3>
            <p className="mt-3 font-mono text-sm leading-relaxed text-ink-muted">{layer.tools.join(" · ")}</p>
          </div>
          <ul className="space-y-3 font-body leading-relaxed text-ink-muted">
            {layer.proof.map(({ at, what }) => (
              <li key={what}><strong className="text-ink">{at}</strong> · {what}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

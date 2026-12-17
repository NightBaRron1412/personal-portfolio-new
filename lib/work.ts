import { profile } from "@/data/profile";

export type Metric = { value: string; label: string };
export type Specimen = "matrix" | "logs" | "road";

type Project = (typeof profile.projects)[number];

export type CaseStudy = Project & {
  slug: string;
  metrics: Metric[];
  specimen: Specimen;
  /** one line for the home page; the full story is on the case study page */
  line: string;
};

const EXTRA: Record<string, Pick<CaseStudy, "metrics" | "specimen" | "line">> = {
  optverse: {
    specimen: "matrix",
    line: "Made Huawei's parallel Cholesky solver give the same answer, to the last bit, on every run.",
    metrics: [
      { value: "Bit-exact", label: "output on every run" },
      { value: "OpenMP", label: "parallel C++ solver" },
      { value: "Mittelmann", label: "benchmark validated" },
    ],
  },
  deepparse: {
    specimen: "logs",
    line: "Raw logs in, templates out: DeepSeek-R1 and Drain parse what rules alone miss.",
    metrics: [
      { value: "97.6%", label: "parsing accuracy, 16 systems" },
      { value: "~100×", label: "faster than per-line LLMs" },
      { value: "EASE 2026", label: "accepted paper" },
    ],
  },
  vehiplus: {
    specimen: "road",
    line: "A Raspberry Pi in the car reads OBD-II and the road, and warns the driver in under 100 ms.",
    metrics: [
      { value: "<100 ms", label: "alert latency" },
      { value: "Pi 4", label: "edge inference" },
      { value: "OTA", label: "update framework" },
    ],
  },
};

export const caseStudies: CaseStudy[] = profile.projects.map((p) => ({ ...p, ...EXTRA[p.slug] }));

export function getCaseStudy(slug: string): CaseStudy | undefined {
  return caseStudies.find((c) => c.slug === slug);
}

export const archive = profile.otherProjects;
export const archiveTags = ["All", ...Array.from(new Set(archive.map((p) => p.tag)))] as const;

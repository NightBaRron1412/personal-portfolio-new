import { profile } from "@/data/profile";

export type Metric = { value: string; label: string };
export type Specimen = "matrix" | "logs" | "road";

type Project = (typeof profile.projects)[number];

export type CaseStudy = Project & {
  slug: string;
  metrics: Metric[];
  specimen: Specimen;
};

const EXTRA: Record<string, Pick<CaseStudy, "metrics" | "specimen">> = {
  optverse: {
    specimen: "matrix",
    metrics: [
      { value: "Bit-exact", label: "output on every run" },
      { value: "OpenMP", label: "parallel C++ solver" },
      { value: "Mittelmann", label: "benchmark validated" },
    ],
  },
  deepparse: {
    specimen: "logs",
    metrics: [
      { value: "97.6%", label: "parsing accuracy" },
      { value: "16", label: "log datasets" },
      { value: "R1 + Drain", label: "hybrid LLM parser" },
    ],
  },
  vehiplus: {
    specimen: "road",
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

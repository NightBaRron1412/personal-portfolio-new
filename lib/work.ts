import { profile } from "@/data/profile";

export type Metric = { value: string; label: string };
export type Specimen = "vram" | "matrix" | "logs" | "road";

/** A merged patch, with its diff trimmed to the lines that matter. */
export type Patch = {
  subject: string;
  file: string;
  /** diff lines, each starting with "+", "-" or a space */
  diff: string[];
  commit: string;
  /** set on patches the three story steps do not already cover */
  story?: { heading: string; body: string };
};

type Project = (typeof profile.projects)[number];

export type CaseStudy = Project & {
  slug: string;
  metrics: Metric[];
  specimen: Specimen;
  /** one line for the home page; the full story is on the case study page */
  line: string;
  patches?: Patch[];
  /** where the main patch landed, oldest first */
  releases?: { date: string; title: string; note: string }[];
};

const EXTRA: Record<string, Pick<CaseStudy, "metrics" | "specimen" | "line" | "patches" | "releases">> = {
  amdgpu: {
    specimen: "vram",
    line: "Fixed a multi-GPU crash at its root in the Linux kernel: one missing flag.",
    metrics: [
      { value: "1 flag", label: "root-cause fix" },
      { value: "Linux 7.1", label: "merged in mainline" },
      { value: "5 series", label: "of stable kernels patched" },
    ],
    // dates are the commit's author date and the kernel release tags
    releases: [
      { date: "Apr 10, 2026", title: "Patch written", note: "Reviewed by Christian König" },
      { date: "Apr 26, 2026", title: "Linux 7.1-rc1", note: "Merged in mainline" },
      {
        date: "May 17, 2026",
        title: "7.0.9 · 6.18.32 · 6.12.90 · 6.6.140",
        note: "Four stable kernels on one day",
      },
      { date: "Jun 14, 2026", title: "Linux 7.1", note: "Final release" },
      { date: "Oct 30, 2026", title: "6.1.191", note: "The fifth stable series" },
    ],
    patches: [
      {
        subject: "drm/amdkfd: Clear VRAM on allocation to prevent stale data exposure",
        file: "amdgpu_amdkfd_gpuvm.c",
        diff: [
          "-alloc_flags = AMDGPU_GEM_CREATE_VRAM_WIPE_ON_RELEASE;",
          "+alloc_flags = AMDGPU_GEM_CREATE_VRAM_WIPE_ON_RELEASE |",
          "+\tAMDGPU_GEM_CREATE_VRAM_CLEARED;",
        ],
        commit: "ad52d61d82181dbdb7f05826de38352d5e550cc2",
      },
      {
        subject: "drm/amdgpu: reject non-user addresses early in GEM_USERPTR ioctl",
        file: "amdgpu_gem.c",
        diff: [
          " if (offset_in_page(args->addr | args->size))",
          " \treturn -EINVAL;",
          " ",
          "+if (!access_ok((void __user *)(uintptr_t)args->addr, args->size))",
          "+\treturn -EFAULT;",
        ],
        commit: "2c34c7b88ba4f04b3a862fac879bfd8567f06541",
        story: {
          heading: "The second patch",
          body: "A program can share its own memory with the GPU through the GEM_USERPTR ioctl. The driver used to accept any address, set up a buffer, and only then find out the address belonged to the kernel. Now one check at the top rejects it before anything is allocated. This one is hardening, not a crash fix. Alex Deucher reviewed it, and it is also in Linux 7.1.",
        },
      },
    ],
  },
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

export const commitUrl = (hash: string) =>
  `https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/commit/?id=${hash}`;

/** One line per archive row, cut from the longer descriptions in the profile. */
const ARCHIVE_LINES: Record<string, string> = {
  "Money Dashboard":
    "Accounts, cards, budgets and goals across currencies, with Gemini insights and voice entry.",
  "Recipe Box":
    "An Arabic-first PWA and Telegram bot that turns links, videos and photos into recipes.",
  "Studio Manager":
    "Runs a photography studio offline, in Arabic: sales, bookings, debts and reports.",
  StockPulse:
    "Scans the S&P 500, combines the signals and sends risk alerts. It never trades for you.",
  "Personal AI Companion":
    "Private streaming chat with memories you can edit and Arabic dialect controls.",
  "Tetris AI Agent": "Weighs every placement in real time and tunes itself by hill climbing.",
  "ATmega32-CTOS": "A layered bare-metal driver suite with clean MCAL and HAL interfaces.",
  "Automated Planning":
    "Planning models for epidemics, factories, warehouses and space colonies.",
};

export const archive = profile.otherProjects.map((p) => ({
  ...p,
  line: ARCHIVE_LINES[p.title] ?? p.description,
}));
export const archiveTags = ["All", ...Array.from(new Set(archive.map((p) => p.tag)))] as const;

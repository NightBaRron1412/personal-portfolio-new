import type { ReactNode } from "react";
import { getCaseStudy, type Specimen } from "@/lib/work";
import { cn } from "@/lib/utils";
import { PatchDiff } from "./patch-diff";

/**
 * One figure per case study, each saying something true about the project at
 * a glance: the kernel diff itself, the floating-point fact behind OptVerse, DeepParse's published
 * results, and how VehiPlus is wired. Plain HTML, so it is crisp and readable
 * at any size and needs no image.
 */
export function ProjectSpecimen({ kind, className }: { kind: Specimen; className?: string }) {
  return (
    <figure
      className={cn(
        "relative flex flex-col justify-center overflow-hidden rounded-core border border-hairline bg-[radial-gradient(120%_90%_at_75%_10%,#22050b_0%,#0a0405_55%,#070304_100%)] p-6 sm:p-8",
        className
      )}
    >
      {kind === "vram" ? <KernelFix /> : kind === "matrix" ? <Determinism /> : kind === "logs" ? <Results /> : <Wiring />}
    </figure>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return (
    <figcaption className="mt-6 hidden font-body text-[13px] leading-snug text-ink-faint sm:block">
      {children}
    </figcaption>
  );
}

/** AMDGPU: the whole fix, as merged. */
function KernelFix() {
  const patch = getCaseStudy("amdgpu")?.patches?.[0];
  if (!patch) return null;
  return (
    <div>
      <PatchDiff patch={patch} />
      <Caption>
        The complete code change. The driver already wiped these buffers on release; now it also
        clears them on allocation.
      </Caption>
    </div>
  );
}

/** OptVerse: why parallel sums drift, and what a fixed order buys. */
function Determinism() {
  return (
    <div>
      <p className="font-mono text-[12px] text-ink-faint">
        Floating-point addition is not associative
      </p>
      <div className="mt-4 space-y-3 font-mono text-[clamp(13px,1.25vw,17px)]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg border border-hairline bg-black/30 px-4 py-3">
          <span className="text-ink-muted">(0.1 + 0.2) + 0.3</span>
          <span className="text-ink">
            0.600000000000000
            <span className="rounded-sm bg-ember-soft px-0.5 text-ember-text">1</span>
          </span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg border border-hairline bg-black/30 px-4 py-3">
          <span className="text-ink-muted">0.1 + (0.2 + 0.3)</span>
          <span className="text-ink">0.6</span>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-hairline p-4">
          <p className="font-body text-[13px] font-semibold text-ink-muted">
            Threads finish in any order
          </p>
          <p className="mt-2 hidden font-body text-[13px] leading-snug text-ink-faint sm:block">
            Partial sums meet in a different order each run, so the answer drifts in its last bits.
          </p>
        </div>
        <div className="rounded-lg border border-ember-line bg-ember-soft/40 p-4">
          <p className="font-body text-[13px] font-semibold text-ink">Fixed reduction order</p>
          <p className="mt-2 hidden font-body text-[13px] leading-snug text-ink-muted sm:block">
            Every run combines the same pairs in the same order, so it matches bit for bit.
          </p>
        </div>
      </div>
      <Caption>Same input, same bits, every run, without giving up the parallel speed.</Caption>
    </div>
  );
}

const PA = [
  { name: "Drain", v: 0.335 },
  { name: "LogPPT", v: 0.916 },
  { name: "LLMParser", v: 0.959 },
  { name: "DeepParse", v: 0.976, me: true },
];

/** DeepParse: the paper's averages across 16 LogHub-2k systems. */
function Results() {
  return (
    <div>
      <p className="font-mono text-[12px] text-ink-faint">
        Parsing accuracy, average of 16 LogHub-2k systems
      </p>
      <div className="mt-5 space-y-3">
        {PA.map((r) => (
          <div
            key={r.name}
            className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3"
          >
            <span
              className={cn(
                "font-body text-[14px]",
                r.me ? "font-semibold text-ink" : "text-ink-muted"
              )}
            >
              {r.name}
            </span>
            <span className="relative h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
              <span
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full",
                  r.me ? "bg-ember shadow-[0_0_12px_rgba(240,40,60,0.7)]" : "bg-white/25"
                )}
                style={{ width: `${r.v * 100}%` }}
              />
            </span>
            <span
              className={cn(
                "text-right font-mono text-[13px]",
                r.me ? "text-ember-text" : "text-ink-muted"
              )}
            >
              {r.v.toFixed(3)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-7 grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-hairline p-4">
          <p className="font-body text-[13px] text-ink-muted">Per-line LLM</p>
          <p className="mt-1 font-headline text-[clamp(1.4rem,2vw,1.9rem)] font-bold text-ink-muted">
            29 s
          </p>
          <p className="font-body text-[12.5px] text-ink-faint">per 100 logs</p>
        </div>
        <div className="rounded-lg border border-ember-line bg-ember-soft/40 p-4">
          <p className="font-body text-[13px] text-ink">DeepParse</p>
          <p className="mt-1 font-headline text-[clamp(1.4rem,2vw,1.9rem)] font-bold text-ember-text">
            0.30 s
          </p>
          <p className="font-body text-[12.5px] text-ink-faint">
            per 100 logs, same templates every time
          </p>
        </div>
      </div>
      <Caption>
        From the paper, accepted at EASE 2026. The LLM writes regex masks once; Drain parses every
        line after that.
      </Caption>
    </div>
  );
}

const NODES = [
  { k: "In", t: "OBD-II adapter", d: "speed, RPM, fuel, coolant" },
  { k: "In", t: "Pi camera", d: "road ahead" },
  { k: "Edge", t: "Raspberry Pi 4", d: "python-OBD · YOLOv5n" },
  { k: "Out", t: "MQTT to Blynk", d: "live dashboard" },
  { k: "Out", t: "Driver alerts", d: "speed and fuel limits" },
];

/** VehiPlus: how the parts connect. */
function Wiring() {
  const [a, b, pi, c, d] = NODES;
  const Node = ({ n, hot }: { n: (typeof NODES)[number]; hot?: boolean }) => (
    <div
      className={cn(
        "rounded-lg border px-4 py-3",
        hot ? "border-ember-line bg-ember-soft/40" : "border-hairline bg-black/30"
      )}
    >
      <p className="font-mono text-[11px] text-ink-faint">{n.k}</p>
      <p className={cn("font-body text-[15px] font-semibold", hot ? "text-ink" : "text-ink")}>
        {n.t}
      </p>
      <p className="font-body text-[12.5px] text-ink-muted">{n.d}</p>
    </div>
  );
  const Arrow = () => (
    <div aria-hidden className="flex items-center justify-center text-ember-text">
      <svg
        viewBox="0 0 24 24"
        className="size-5 rotate-90 sm:rotate-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M4 12h15M13 6l6 6-6 6" />
      </svg>
    </div>
  );
  return (
    <div>
      <p className="font-mono text-[12px] text-ink-faint">How it is wired</p>
      <div className="mt-5 grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1.05fr)_1.5rem_minmax(0,1fr)]">
        <div className="space-y-3">
          <Node n={a} />
          <Node n={b} />
        </div>
        <Arrow />
        <Node n={pi} hot />
        <Arrow />
        <div className="space-y-3">
          <Node n={c} />
          <Node n={d} />
        </div>
      </div>
      <Caption>
        Telemetry and object detection run on the Pi in the car; the dashboard and alert limits sync
        over MQTT.
      </Caption>
    </div>
  );
}

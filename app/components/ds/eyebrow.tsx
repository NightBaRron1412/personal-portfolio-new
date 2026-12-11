import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EyebrowProps = {
  children: ReactNode;
  /** live: pulsing ember dot (current, happening now). idle: static grey dot (past). */
  dot?: "live" | "idle" | "none";
  className?: string;
};

/** Mono metadata line, for example: PROJECT 03 · C++ / OPENMP · SHIPPED */
export function Eyebrow({ children, dot = "none", className }: EyebrowProps) {
  return (
    <p
      className={cn(
        "flex items-center gap-2.5 font-mono text-[11.5px] font-medium tracking-[0.12em] text-ink-muted uppercase",
        className,
      )}
    >
      {dot === "live" ? (
        <span aria-hidden className="ap-live-dot size-1.5 shrink-0 rounded-full bg-ember text-ember" />
      ) : null}
      {dot === "idle" ? <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-ink-faint" /> : null}
      <span>{children}</span>
    </p>
  );
}

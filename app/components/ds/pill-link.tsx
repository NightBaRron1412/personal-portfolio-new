import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type PillVariant = "primary" | "secondary" | "tertiary";

type PillLinkProps = {
  href: string;
  label: string;
  /** Short mono note after the label, for example "PDF · 180 KB". */
  meta?: string;
  /** Icon in the round well on the right. Defaults to an up-right arrow. */
  icon?: ReactNode;
  variant?: PillVariant;
  /** Direction the icon nudges on hover: "out" for links, "down" for downloads. */
  nudge?: "out" | "down";
  className?: string;
  download?: boolean;
};

const shell: Record<PillVariant, string> = {
  primary: "bg-ink text-obsidian border-transparent hover:bg-ink/90",
  secondary: "bg-shell text-ink border-hairline-strong hover:bg-white/[0.06]",
  tertiary: "bg-transparent text-ink border-hairline hover:border-hairline-strong hover:bg-shell",
};

const well: Record<PillVariant, string> = {
  primary: "bg-obsidian/[0.08] text-obsidian",
  secondary: "bg-ember-soft text-ember-text border border-ember-line",
  tertiary: "bg-shell text-ink-muted",
};

/**
 * Button-in-button pill: label and mono meta on the left, a round icon well
 * on the right that nudges toward where the link goes.
 */
export function PillLink({
  href,
  label,
  meta,
  icon,
  variant = "secondary",
  nudge = "out",
  className,
  download,
}: PillLinkProps) {
  const external = /^https?:\/\//.test(href);
  const content = (
    <>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className={cn("font-body font-bold tracking-[-0.015em]", variant === "tertiary" ? "text-[14px]" : "text-[15px]")}>
          {label}
        </span>
        {meta ? (
          <span className={cn("font-mono text-[11.5px] tracking-[0.02em]", variant === "primary" ? "text-obsidian/60" : "text-ink-faint")}>
            {meta}
          </span>
        ) : null}
      </span>
      <span
        aria-hidden
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full transition-transform duration-[420ms] ease-spring",
          nudge === "out"
            ? "group-hover:translate-x-px group-hover:-translate-y-px group-hover:scale-[1.06]"
            : "group-hover:translate-y-px group-hover:scale-[1.06]",
          well[variant],
        )}
      >
        {icon ?? <ArrowUpRight className="size-4" />}
      </span>
    </>
  );
  const classes = cn(
    "group flex min-h-12 items-center justify-between gap-4 rounded-pill border py-1.5 pr-1.5 pl-5",
    "transition-[transform,background-color,border-color] duration-[420ms] ease-spring",
    "hover:-translate-y-px active:scale-[0.985]",
    "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ember",
    shell[variant],
    className,
  );

  if (external || download || href.endsWith(".pdf")) {
    return (
      <a
        href={href}
        className={classes}
        {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
        {...(download ? { download: "" } : {})}
      >
        {content}
      </a>
    );
  }
  return (
    <Link href={href as Route} className={classes}>
      {content}
    </Link>
  );
}

import { Fragment } from "react";
import type { Patch } from "@/lib/work";
import { cn } from "@/lib/utils";

/** A merged kernel diff. Long names wrap at underscores, so phones never scroll sideways. */
export function PatchDiff({ patch }: { patch: Patch }) {
  return (
    <div>
      <p className="font-mono text-[12px] text-ink-muted">{patch.file}</p>
      <pre className="mt-4 overflow-hidden rounded-lg border border-hairline bg-black/30 py-3 font-mono text-[clamp(11px,1.25vw,16px)] leading-relaxed [font-variant-ligatures:none]">
        <code>
          {patch.diff.map((line, i) => {
            const sign = line[0];
            const text = line.slice(1);
            const code = text.trimStart();
            return (
              <span
                key={i}
                className={cn(
                  "grid min-h-[1.6em] grid-cols-[1.25rem_minmax(0,1fr)] px-3 sm:px-4",
                  sign === "+" && "bg-ember-soft text-ink",
                  sign !== "+" && "text-ink-muted"
                )}
              >
                <span className={sign === "+" ? "text-ember-text" : undefined}>{sign}</span>
                <span
                  className={cn(
                    "[overflow-wrap:anywhere] whitespace-pre-wrap",
                    code.length < text.length && "pl-[4ch]"
                  )}
                >
                  {code.split(/(?<=_)/).map((part, j) => (
                    <Fragment key={j}>
                      {part}
                      <wbr />
                    </Fragment>
                  ))}
                </span>
              </span>
            );
          })}
        </code>
      </pre>
    </div>
  );
}

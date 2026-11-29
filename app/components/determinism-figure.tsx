"use client";

import { useMemo, useState } from "react";
import { makeValues, deterministicSum, parallelSum, rng, fmt, firstDiff, N, THREADS } from "@/lib/determinism";

const RUNS = 6;

/**
 * Fig. 1, the site's signature. Real arithmetic, run in the browser: the same
 * 10,000 doubles summed by a simulated 8-thread reduction. With a dynamic schedule
 * the last digits move between runs; with a fixed order they never do.
 * The first frame uses fixed seeds so server and client render identically.
 */
export function DeterminismFigure({ figure = "Fig. 1", className = "" }: { figure?: string; className?: string }) {
  const values = useMemo(() => makeValues(), []);
  const fixed = useMemo(() => fmt(deterministicSum(values)), [values]);
  const [round, setRound] = useState(0);
  const parallel = useMemo(
    () =>
      Array.from({ length: RUNS }, (_, i) =>
        fmt(parallelSum(values, round === 0 ? rng(i + 1) : Math.random))
      ),
    [values, round]
  );
  const distinct = new Set(parallel).size;

  return (
    <figure className={`border-t border-ink ${className}`} aria-labelledby="fig1-cap">
      <div className="flex items-baseline justify-between gap-4 py-3">
        <p className="label">
          <span className="text-ink">{figure}</span> &nbsp;{N.toLocaleString("en-US")} numbers · {THREADS} threads<span className="hidden sm:inline"> · {RUNS} runs</span>
        </p>
        <button
          type="button"
          onClick={() => setRound((r) => r + 1)}
          className="group label -my-2 inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap text-ink hover:text-signal"
        >
          Run again <span aria-hidden className="inline-block transition-transform duration-500 ease-out group-hover:rotate-180">↻</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-x-4 border-t border-rule pt-4 font-mono text-[12px] leading-[1.9] sm:gap-x-8 sm:text-[13px]">
        <div>
          <p className="label mb-2">Parallel, any order</p>
          <ol aria-label="Results with a dynamic schedule">
            {parallel.map((v, i) => {
              const d = firstDiff(v, fixed);
              return (
                <li key={`${round}-${i}`} className="settle tabular-nums" style={{ animationDelay: `${i * 55}ms` }}>
                  {d < 0 ? v : (
                    <>
                      {v.slice(0, d)}
                      <span className="diff">{v.slice(d)}</span>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-3 border-t border-rule pt-2 font-sans text-sm text-ink" aria-live="polite">
            <span className="text-signal">{distinct}</span> different answers
          </p>
        </div>
        <div>
          <p className="label mb-2">Fixed order</p>
          <ol aria-label="Results with a deterministic schedule">
            {parallel.map((_, i) => (
              <li key={i} className="tabular-nums text-ink-2">
                {fixed}
              </li>
            ))}
          </ol>
          <p className="mt-3 border-t border-rule pt-2 font-sans text-sm text-ink">1 answer, every time</p>
        </div>
      </div>

      <figcaption id="fig1-cap" className="mt-5 max-w-prose text-sm leading-relaxed text-ink-2">
        Floating-point addition isn&rsquo;t associative, so the order in which parallel threads happen to finish leaks
        into the result. Making a solver give the second column without losing the speed of the first was my job on
        Huawei&rsquo;s OptVerse. This figure is computed live in your browser.
      </figcaption>
    </figure>
  );
}

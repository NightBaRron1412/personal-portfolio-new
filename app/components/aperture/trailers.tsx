"use client";

import Image from "next/image";
import { useRef } from "react";
import { profile } from "@/data/profile";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";

const RANK: Record<string, number> = { "Reviewed-by": 0, "Tested-by": 1, "Acked-by": 2 };
const PEOPLE = [...profile.testimonials].sort(
  (a, b) => (RANK[a.trailer] ?? 9) - (RANK[b.trailer] ?? 9)
);

/**
 * References as the trailers of a kernel patch: the people who worked with
 * Amir sign off on it, each with the line that says it best. Scrolling prints
 * the trailers one by one; each opens to the full note. Without motion (or
 * without JS) the whole patch is printed.
 */
export function Trailers() {
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;
      const rows = [...el.querySelectorAll<HTMLElement>("[data-trailer]")];
      const n = rows.length;
      let shown = -1;
      const set = (k: number) => {
        if (k === shown) return;
        shown = k;
        el.dataset.armed = "";
        rows.forEach((r, i) => {
          r.toggleAttribute("data-on", i < k);
          r.toggleAttribute("data-cur", i === k - 1);
        });
        el.toggleAttribute("data-done", k >= n);
      };
      set(0);
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top 80%",
        end: "bottom 80%",
        onUpdate: (self) => set(Math.min(n, Math.floor(self.progress * (n + 0.6)))),
        onLeaveBack: () => set(0),
      });
      return () => {
        st.kill();
        delete el.dataset.armed;
        el.removeAttribute("data-done");
        rows.forEach((r) => {
          r.removeAttribute("data-on");
          r.removeAttribute("data-cur");
        });
      };
    },
    { scope: root }
  );

  return (
    <div ref={root} className="ap-tr mx-auto max-w-[62rem]">
      <div aria-hidden className="font-mono text-[12px] text-ink-faint sm:text-[13px]">
        <p>
          <span className="text-ember-text">[PATCH]</span> hire: Amir Shetaia
        </p>
        <p className="mt-1">---</p>
      </div>

      <ul aria-label="References" className="mt-3">
        {PEOPLE.map((t) => (
          <li
            key={t.name}
            data-trailer
            className="ap-tr-row grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 border-t border-hairline py-5 sm:grid-cols-[48px_minmax(0,1fr)] sm:gap-x-6 sm:py-6"
          >
            <Image
              src={t.avatar}
              alt=""
              width={96}
              height={96}
              className="ap-tr-face mt-1 size-10 rounded-full object-cover grayscale sm:size-12"
            />
            <figure className="min-w-0">
              <figcaption className="font-mono text-[12px] leading-relaxed text-ink-faint sm:text-[13px]">
                <span className="ap-tr-tag">{t.trailer}:</span>{" "}
                <span className="text-ink">{t.name}</span>
                <span className="block sm:inline">
                  <span className="hidden sm:inline"> · </span>
                  {t.title}
                </span>
              </figcaption>
              <blockquote className="ap-tr-pull mt-2 font-headline text-[clamp(1.2rem,2.3vw,1.85rem)] leading-[1.2] font-bold tracking-[-0.02em] text-ink">
                “{t.pull}”
              </blockquote>
              <details className="group/full mt-3">
                <summary className="inline-flex min-h-6 cursor-pointer list-none items-center font-mono text-[12px] text-ink-faint transition-colors hover:text-ember-text [&::-webkit-details-marker]:hidden">
                  <span className="group-open/full:hidden">+ full note</span>
                  <span className="hidden group-open/full:inline">− full note</span>
                </summary>
                <p className="mt-2 max-w-[62ch] font-body text-[15px] leading-relaxed text-ink-muted">
                  {t.quote}
                </p>
              </details>
            </figure>
          </li>
        ))}
      </ul>

      <p
        aria-hidden
        className="border-t border-hairline pt-4 font-mono text-[12px] text-ink-faint sm:text-[13px]"
      >
        <span className="ap-tr-tag">Signed-off-by:</span> Amir Shetaia
        <span className="ap-tr-applied"> · applied</span>
      </p>
    </div>
  );
}

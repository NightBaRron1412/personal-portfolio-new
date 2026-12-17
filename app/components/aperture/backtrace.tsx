"use client";

import { useRef } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { useMotionGSAP } from "../ds/use-motion";
import { ABOUT_TRACE, aboutAt, aboutRunway } from "./about-story";

type Frame = { fn: string; at: string; when: string; proof: string };

// newest first, the way a debugger prints it; #0 is today
const FRAMES: Frame[] = [
  { fn: "rocm::amdgpu_driver", at: "AMD", when: "Toronto · 2026 – now", proof: "now" },
  { fn: "solver::deterministic", at: "Huawei R&D", when: "2024 – 2026", proof: "R&D" },
  { fn: "research::llm_logs", at: "Queen's", when: "MASc · 2024 – 2025", proof: "4.3/4.3" },
  { fn: "cloud::ict_final", at: "Huawei", when: "Shenzhen 2024 · ICT Academy Ambassador", proof: "1st" },
  { fn: "embedded::firmware", at: "Siemens EDA, Valeo", when: "2022 – 2023", proof: "Embedded" },
  {
    fn: "club::cofounder",
    at: "Mansoura Robotics Club",
    when: "Participants across 4 hackathons",
    proof: "4,000+",
  },
  { fn: "main", at: "Mansoura", when: "BEng Mechatronics · 2019 – 2024", proof: "3.80" },
];

/** Tells the portrait to open (or close) its Mangekyō: the trace has reached today. */
export const EYES_EVENT = "ap:portrait-eyes";

/**
 * The career as a debugger's backtrace. Scrolling prints the frames oldest
 * first, from main() up, and the cursor comes to rest on #0, where the
 * portrait beside it answers with its eyes. Without motion (or without JS)
 * the whole trace is printed, #0 current.
 */
export function Backtrace() {
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el || reduced) return;
      const rows = [...el.querySelectorAll<HTMLElement>("[data-frame]")];
      const n = rows.length;
      let shown = -1;
      let woke = false;
      const set = (k: number) => {
        if (k === shown) return;
        shown = k;
        el.dataset.armed = "";
        // rows are newest first: row i is frame #i, printed once k frames are out
        rows.forEach((r, i) => {
          const out = n - 1 - i < k;
          r.toggleAttribute("data-on", out);
          r.toggleAttribute("data-cur", out && n - 1 - i === k - 1);
        });
        const wake = k >= n;
        if (wake !== woke) {
          woke = wake;
          window.dispatchEvent(new CustomEvent(EYES_EVENT, { detail: wake }));
        }
      };
      // One scroll position controls both the physical reel and its cursor.
      // A second viewport trigger used to disarm the trace as the rows moved,
      // briefly restoring the static AMD highlight halfway through the history.
      const about = aboutRunway(el);
      const reel = el.closest<HTMLElement>("[data-reel]");
      const windowEl = reel?.parentElement;
      let stops: number[] = [];
      const measure = () => {
        if (!reel || !windowEl || !windowEl.clientHeight) return;
        const compact = matchMedia("(max-width: 1023px)").matches;
        stops = [];
        if (!compact) return;
        const center = windowEl.clientHeight * 0.48;
        const top = reel.getBoundingClientRect().top;
        const centers = rows
          .map((row) => {
            const box = row.getBoundingClientRect();
            return Math.max(0, box.top + box.height / 2 - top - center);
          })
          .reverse();
        // AMD is the last stop. There is no extra beat for the desktop logos.
        // Ease the focus down over the last three frames so the debugger
        // prompt finishes above the fade instead of leaving half a pane empty.
        const last = centers[n - 1];
        const spare = Math.max(0, last + windowEl.clientHeight * 0.91 - reel.offsetHeight);
        const start = centers[n - 4];
        const travel = Math.max(1, last - start);
        const shift = Math.min(spare, travel * 0.55);
        stops = [0, ...centers.map((y) => y - shift * Math.max(0, y - start) / travel)];
      };
      const paint = (progress: number) => {
        // Wide screens already fit all seven rows. Keep today selected
        // while the scan resolves, with no extra scroll per entry.
        const position = stops.length ? progress * n : n;
        const index = Math.min(n - 1, Math.floor(position));
        const t = position - index;
        if (reel) {
          const y = stops.length ? stops[index] + (stops[index + 1] - stops[index]) * t : 0;
          reel.style.transform = stops.length ? `translate3d(0,${-y}px,0)` : "";
        }
        set(Math.min(n, Math.round(position)));
      };
      const st = ScrollTrigger.create({
        trigger: about ?? el,
        start: about ? aboutAt(about, ABOUT_TRACE[0]) : "top 85%",
        end: about ? aboutAt(about, ABOUT_TRACE[1]) : "bottom 85%",
        onUpdate: (self) => paint(self.progress),
        onRefresh: (self) => {
          measure();
          paint(self.progress);
        },
      });
      measure();
      paint(st.progress);
      return () => {
        st.kill();
        if (reel) reel.style.transform = "";
        delete el.dataset.armed;
        rows.forEach((r) => {
          r.removeAttribute("data-on");
          r.removeAttribute("data-cur");
        });
        if (woke) window.dispatchEvent(new CustomEvent(EYES_EVENT, { detail: false }));
      };
    },
    { scope: root }
  );

  return (
    <div
      ref={root}
      className="ap-bt rounded-2xl border border-hairline bg-[#0a0406]/70 px-4 py-3.5 font-mono text-[12.5px] sm:px-5 sm:text-[13.5px]"
    >
      <p className="text-ink-faint" aria-hidden>
        (gdb) bt · thread 1 &quot;amir&quot;
      </p>
      <ol aria-label="Career, newest first" className="mt-2">
        {FRAMES.map((f, i) => (
          <li
            key={f.fn}
            data-frame
            className="ap-bt-frame grid grid-cols-[2.2em_minmax(0,1fr)_auto] items-baseline gap-x-3 border-t border-hairline py-2"
          >
            <span className="ap-bt-n text-ink-faint">#{i}</span>
            <span className="min-w-0 text-ink-muted">
              <b className="ap-bt-fn font-semibold text-ink">{f.fn}()</b> at {f.at}
              <span className="block text-[0.92em] text-ink-faint">{f.when}</span>
            </span>
            <span className="ap-bt-proof font-headline text-[clamp(18px,2vw,26px)] leading-none font-extrabold tracking-[-0.02em]">
              {f.proof}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-ink-faint" aria-hidden>
        <span>(gdb) </span>
        <span className="ap-bt-caret" />
      </p>
    </div>
  );
}

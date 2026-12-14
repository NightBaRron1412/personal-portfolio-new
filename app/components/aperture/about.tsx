"use client";

import Link from "next/link";
import { Fragment, useRef } from "react";

import { profile } from "@/data/profile";
import { ScrollTrigger } from "@/lib/gsap";
import { scrollToId } from "@/lib/utils";
import { useMotionGSAP } from "../ds/use-motion";
import { ScanPortrait } from "./scan-portrait";

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => {
  const t = cl((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The footnotes: each one is the proof behind a marked word in the story. */
type Note = {
  n: number;
  value: string;
  label: string;
  note: string;
  proof: { label: string; href?: "/work/deepparse"; section?: string };
};
const NOTES: Note[] = [
  {
    n: 1,
    value: "1st",
    label: "Huawei ICT Competition",
    note: "Global final, Cloud Track · Shenzhen 2024",
    proof: { label: "See the award", section: "education" },
  },
  {
    n: 2,
    value: "97.6%",
    label: "DeepParse parsing accuracy",
    note: "Across 16 systems · paper accepted at EASE 2026",
    proof: { label: "Read the case study", href: "/work/deepparse" },
  },
  {
    n: 3,
    value: "4.3",
    label: "MASc GPA, out of 4.3",
    note: "Queen's University",
    proof: { label: "See education", section: "education" },
  },
  {
    n: 4,
    value: "4,000+",
    label: "People reached",
    note: "Talks, workshops and communities",
    proof: { label: "See community", section: "education" },
  },
];

/** The story, word by word. `hot` words burn ember when lit; `fn` puts that footnote's marker after the word. */
type Word = { t: string; hot?: boolean; fn?: number };
const STORY: Word[] = [
  { t: "Linux" },
  { t: "GPU" },
  { t: "drivers" },
  { t: "for" },
  { t: "ROCm", hot: true },
  { t: "at" },
  { t: "AMD.", hot: true },
  { t: "Before" },
  { t: "that," },
  { t: "deterministic" },
  { t: "solvers" },
  { t: "at" },
  { t: "Huawei,", hot: true, fn: 1 },
  { t: "LLM", hot: true },
  { t: "research", hot: true, fn: 2 },
  { t: "at" },
  { t: "Queen's,", hot: true, fn: 3 },
  { t: "and" },
  { t: "years" },
  { t: "of" },
  { t: "embedded" },
  { t: "work" },
  { t: "in" },
  { t: "cars", hot: true },
  { t: "and" },
  { t: "robots.", hot: true, fn: 4 },
];

const GAP = 18; // px between stacked side notes

/**
 * About, as one scene: the story and its proof. The story lights word by word as
 * it scrolls through the reading zone. Four marked words carry a footnote; when a
 * marked word lights, its note switches on: on wide screens the notes sit in a
 * margin rail beside the line their marker is on, and a hairline draws across the
 * gutter from that line to the note. Phones list the notes under the story.
 * The server renders every note switched on, so no-JS, reduced motion and screen
 * readers get the plain facts; markers are real links to their notes.
 */
export function ApAbout() {
  const root = useRef<HTMLDivElement>(null);

  useMotionGSAP(
    ({ reduced }) => {
      const el = root.current;
      if (!el) return;

      const scene = el.querySelector<HTMLElement>("[data-scene]")!;
      const story = el.querySelector<HTMLElement>("[data-story]")!;
      const rail = el.querySelector<HTMLElement>("[data-rail]")!;
      const svg = el.querySelector<SVGSVGElement>("[data-wires]")!;
      const marks = NOTES.map((n) => el.querySelector<HTMLElement>(`[data-mark="${n.n}"]`)!);
      const notes = NOTES.map((n) => el.querySelector<HTMLElement>(`[data-note="${n.n}"]`)!);
      const wires = NOTES.map((n) => svg.querySelector<SVGPathElement>(`[data-wire="${n.n}"]`)!);
      const wide = window.matchMedia("(min-width: 1024px)");

      // Side notes: on wide screens each note sits level with its marker's line,
      // pushed down only when it would overlap the note above. Then the wires.
      const layout = () => {
        if (!wide.matches) {
          rail.style.height = "";
          notes.forEach((n) => (n.style.top = ""));
          wires.forEach((w) => w.removeAttribute("d"));
          return;
        }
        const box = scene.getBoundingClientRect();
        const railBox = rail.getBoundingClientRect();
        const storyRight =
          story.getBoundingClientRect().right -
          box.left -
          parseFloat(getComputedStyle(story).paddingRight || "0");
        let floor = 0;
        notes.forEach((note, i) => {
          const m = marks[i]!.getBoundingClientRect();
          const markY = m.top + m.height / 2 - railBox.top;
          const anchor = note.querySelector<HTMLElement>("[data-anchor]")!;
          const anchorOff = anchor.offsetTop + anchor.offsetHeight / 2;
          const top = Math.max(markY - anchorOff, floor);
          note.style.top = `${top}px`;
          floor = top + note.offsetHeight + GAP;

          const y1 = m.top + m.height / 2 - box.top;
          const y2 = railBox.top - box.top + top + anchorOff;
          // a PCB-style trace: out of the story edge, down its own lane in the gutter, into the note
          const x1 = storyRight + 10;
          const x2 = railBox.left - box.left - 8;
          const lane = x1 + (x2 - x1) * (0.3 + 0.13 * i);
          const r = Math.min(8, Math.abs(y2 - y1) / 2);
          const dir = y2 >= y1 ? 1 : -1;
          const w = wires[i]!;
          w.setAttribute(
            "d",
            r < 1
              ? `M${x1} ${y1} H${x2}`
              : `M${x1} ${y1} H${lane - r} Q${lane} ${y1} ${lane} ${y1 + r * dir} V${y2 - r * dir} Q${lane} ${y2} ${lane + r} ${y2} H${x2}`
          );
          const len = w.getTotalLength();
          w.style.strokeDasharray = `${len}`;
          w.style.setProperty("--len", `${len}`);
        });
        rail.style.height = `${Math.max(0, floor - GAP)}px`;
        svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
      };

      const ro = new ResizeObserver(() => layout());
      ro.observe(scene);
      ro.observe(story);
      layout();
      document.fonts?.ready.then(layout).catch(() => {});
      wide.addEventListener("change", layout);

      const cleanupLayout = () => {
        ro.disconnect();
        wide.removeEventListener("change", layout);
      };
      if (reduced) return cleanupLayout;

      // The story lights word by word; a marked word that lights switches its note on.
      const words = [...story.querySelectorAll<HTMLElement>("[data-w]")];
      const count = words.length;
      const owner = NOTES.map((n) => words.findIndex((w) => w.dataset.fn === String(n.n)));
      const light = (p: number) => {
        words.forEach((w, i) => {
          const k = ss(i / count - 0.04, i / count + 0.1, p * 1.12);
          w.style.opacity = String(0.16 + 0.84 * k);
          w.style.filter = k < 0.98 ? `blur(${((1 - k) * 3).toFixed(2)}px)` : "";
          w.toggleAttribute("data-lit", k > 0.65);
        });
        NOTES.forEach((_, i) => {
          const on = words[owner[i]!]?.hasAttribute("data-lit") ?? true;
          notes[i]!.toggleAttribute("data-on", on);
          marks[i]!.toggleAttribute("data-on", on);
          wires[i]!.toggleAttribute("data-on", on);
        });
      };
      scene.setAttribute("data-armed", "");
      light(0);
      const st = ScrollTrigger.create({
        trigger: story,
        start: "top 88%",
        end: "bottom 52%",
        scrub: true,
        onUpdate: (s) => light(s.progress),
        onRefresh: (s) => {
          layout();
          light(s.progress);
        },
      });

      return () => {
        st.kill();
        cleanupLayout();
        scene.removeAttribute("data-armed");
        words.forEach((w) => {
          w.style.opacity = "";
          w.style.filter = "";
          w.removeAttribute("data-lit");
        });
        [...notes, ...marks, ...wires].forEach((x) => x.removeAttribute("data-on"));
      };
    },
    { scope: root }
  );

  return (
    <div ref={root}>
      <div
        data-scene
        className="ap-fn relative grid gap-12 lg:grid-cols-12 lg:items-start lg:gap-x-8 xl:gap-x-10"
      >
        <figure className="lg:col-span-4">
          <div className="rounded-bezel border border-hairline bg-shell p-1.5">
            <ScanPortrait
              src="/images/portrait-scan.webp"
              depth="/images/portrait-depth.png"
              poster="/images/portrait-scan-bw.webp"
              alt={`Portrait of ${profile.name}`}
              className="aspect-[3/4] w-full rounded-core"
            />
          </div>
          <figcaption className="mt-4 flex items-baseline justify-between gap-4 font-mono text-[12px] whitespace-nowrap text-ink-faint">
            <span>Depth scan</span>
            <span>
              Toronto <span className="text-ink-faint/70">· 43.65° N 79.38° W</span>
            </span>
          </figcaption>
        </figure>

        <p
          data-story
          className="ap-fn-story font-headline text-[clamp(1.6rem,2.35vw,2.3rem)] leading-[1.32] font-semibold tracking-[-0.02em] text-ink lg:col-span-5 lg:pt-6 lg:pr-6 xl:pr-10"
        >
          {STORY.map((w, i) => (
            <Fragment key={i}>
              {i > 0 ? " " : null}
              <span className={w.fn ? "whitespace-nowrap" : undefined}>
                <span data-w data-fn={w.fn} data-hot={w.hot || undefined} className="ap-about-word">
                  {w.t}
                </span>
                {w.fn ? (
                  <sup className="ap-fn-sup">
                    <a
                      data-mark={w.fn}
                      id={`about-ref-${w.fn}`}
                      href={`#about-note-${w.fn}`}
                      aria-label={`Note ${w.fn}`}
                      className="ap-fn-mark"
                    >
                      {w.fn}
                    </a>
                  </sup>
                ) : null}
              </span>
            </Fragment>
          ))}
        </p>

        {/* margin rail on wide screens, footnotes under the story on phones */}
        <ol
          data-rail
          aria-label="Notes"
          className="relative grid gap-x-6 gap-y-8 border-t border-hairline pt-8 sm:grid-cols-2 lg:col-span-3 lg:block lg:border-t-0 lg:pt-0"
        >
          {NOTES.map((n) => (
            <li
              key={n.n}
              id={`about-note-${n.n}`}
              data-note={n.n}
              className="ap-fn-note grid grid-cols-[1.75rem_1fr] gap-x-3 lg:absolute lg:inset-x-0"
            >
              <span className="ap-fn-tag mt-[0.55rem] font-mono">{n.n}</span>
              <div>
                <p
                  data-anchor
                  className="ap-fn-value font-headline text-[clamp(2rem,2.6vw,2.6rem)] leading-none font-bold tracking-[-0.03em] tabular-nums"
                >
                  {n.value}
                </p>
                <p className="mt-2 font-body text-[14.5px] font-semibold text-ink">{n.label}</p>
                <p className="mt-0.5 font-body text-[13px] leading-snug text-ink-faint">{n.note}</p>
                {n.proof.href ? (
                  <Link href={n.proof.href} className="ap-fn-proof">
                    {n.proof.label} <span aria-hidden>↗</span>
                  </Link>
                ) : (
                  <a
                    href={`#${n.proof.section}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToId(n.proof.section!);
                    }}
                    className="ap-fn-proof"
                  >
                    {n.proof.label} <span aria-hidden>↓</span>
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>

        {/* hairlines from each marked line, across the gutter, to its note (wide screens) */}
        <svg
          data-wires
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden size-full overflow-visible lg:block"
        >
          {NOTES.map((n) => (
            <path key={n.n} data-wire={n.n} className="ap-fn-wire" fill="none" />
          ))}
        </svg>
      </div>
    </div>
  );
}

import { Download, Github } from "lucide-react";
import { Bezel } from "../components/ds/bezel";
import { Eyebrow } from "../components/ds/eyebrow";
import { PillLink } from "../components/ds/pill-link";
import { SmoothScroll } from "../components/ds/smooth-scroll";
import { SplitHeading } from "../components/ds/split-heading";
import { MotionToggle } from "../components/motion-toggle";
import { ThemeToggle } from "../components/theme-toggle";
import { profile } from "@/data/profile";

const SWATCHES = [
  ["Obsidian", "bg-obsidian", "Page"],
  ["Core", "bg-core", "Card core"],
  ["Core deep", "bg-core-deep", "Card core bottom"],
  ["Ink", "bg-ink", "Primary text"],
  ["Ink muted", "bg-ink-muted", "Secondary text"],
  ["Ink faint", "bg-ink-faint", "Meta"],
  ["Ember", "bg-ember", "Signal accent"],
  ["Ember text", "bg-ember-text", "Accent text"],
  ["Live", "bg-live", "Live data only"],
] as const;

/**
 * Phase 0 design system lab: tokens, type, primitives and motion, in
 * isolation, so they can be reviewed on a preview before any section uses them.
 */
export default function LabPage() {
  return (
    <SmoothScroll>
      <div className="relative z-10 min-h-screen bg-obsidian font-body text-ink">
        <div className="mx-auto max-w-6xl px-5 pt-10 pb-40 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <Eyebrow dot="live">Aperture lab · phase 0 · design system</Eyebrow>
            <div className="flex items-center gap-2">
              <MotionToggle />
              <ThemeToggle />
            </div>
          </header>

          <section className="pt-24 pb-32">
            <SplitHeading
              as="h1"
              by="chars"
              trigger="mount"
              className="font-headline text-[clamp(56px,13vw,200px)] leading-[0.9] font-extrabold tracking-[-0.035em] [font-stretch:118%]"
            >
              {profile.name}
            </SplitHeading>
            <SplitHeading
              as="p"
              by="lines"
              trigger="mount"
              delay={0.35}
              className="mt-8 max-w-3xl text-[clamp(20px,2.2vw,28px)] leading-snug text-ink-muted"
            >
              I build the layers most software never sees: GPU drivers, deterministic solvers, and the
              systems underneath.
            </SplitHeading>
          </section>

          <section className="grid gap-5 md:grid-cols-2">
            <Bezel as="article">
              <Eyebrow dot="live">Project 01 · C++ / OpenMP · shipped</Eyebrow>
              <h2 className="mt-4 font-headline text-3xl font-extrabold tracking-[-0.03em]">
                OptVerse deterministic solver
              </h2>
              <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-ink-muted">
                Double bezel card with a mono eyebrow, a live dot, and the three pill variants.
              </p>
              <div className="mt-6 grid gap-2.5">
                <PillLink variant="primary" href="#types" label="Read the case study" meta="6 min" />
                <PillLink
                  variant="secondary"
                  href={profile.resumeUrl}
                  label="Download résumé"
                  meta="PDF"
                  nudge="down"
                  download
                  icon={<Download className="size-4" />}
                />
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <PillLink
                    variant="tertiary"
                    href={profile.social.github}
                    label="Source"
                    icon={<Github className="size-4" />}
                  />
                  <PillLink variant="tertiary" href="#motion" label="Benchmarks" />
                </div>
              </div>
            </Bezel>

            <Bezel as="article" coreClassName="flex flex-col justify-between gap-8">
              <Eyebrow dot="idle">Archive 00 · older work</Eyebrow>
              <div>
                <p className="font-mono text-sm text-ink-faint">Easing</p>
                <p className="mt-1 font-mono text-lg">spring · cubic-bezier(0.32, 0.72, 0, 1)</p>
                <p className="mt-4 font-mono text-sm text-ink-faint">Durations</p>
                <p className="mt-1 font-mono text-lg">140 · 240 · 420 · 720 · 1200 ms</p>
              </div>
            </Bezel>
          </section>

          <section id="types" className="pt-32">
            <SplitHeading by="words" className="font-headline text-5xl font-extrabold tracking-[-0.03em] sm:text-7xl">
              Color tokens
            </SplitHeading>
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {SWATCHES.map(([name, bg, use]) => (
                <li key={name} className="overflow-hidden rounded-media border border-hairline">
                  <div className={`h-20 ${bg}`} />
                  <div className="p-3">
                    <p className="text-sm font-semibold">{name}</p>
                    <p className="text-[13px] text-ink-faint">{use}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id="motion" className="pt-32">
            <SplitHeading by="words" className="font-headline text-5xl font-extrabold tracking-[-0.03em] sm:text-7xl">
              Type that moves
            </SplitHeading>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              <Bezel>
                <p className="font-mono text-[13px] text-ink-faint">Headline · Hubot Sans</p>
                <p className="mt-3 font-headline text-6xl font-black tracking-[-0.03em] [font-stretch:125%]">Aa</p>
              </Bezel>
              <Bezel>
                <p className="font-mono text-[13px] text-ink-faint">Body · Mona Sans</p>
                <p className="mt-3 text-[17px] leading-relaxed">{profile.hero.bio}</p>
              </Bezel>
              <Bezel>
                <p className="font-mono text-[13px] text-ink-faint">Mono · JetBrains Mono</p>
                <p className="mt-3 font-mono text-xl font-semibold">rocm · c++ · kernel</p>
              </Bezel>
            </div>
            <SplitHeading
              as="p"
              by="lines"
              className="mt-24 max-w-4xl font-headline text-[clamp(28px,4vw,56px)] leading-[1.05] font-bold tracking-[-0.025em]"
            >
              Lines rise out of masks as they scroll into view. With reduced motion on, this is plain text
              and nothing moves.
            </SplitHeading>
          </section>
        </div>
      </div>
    </SmoothScroll>
  );
}

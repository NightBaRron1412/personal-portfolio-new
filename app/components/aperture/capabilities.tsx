"use client";

import { useRef, useState } from "react";
import { profile } from "@/data/profile";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import { useMotionGSAP } from "../ds/use-motion";
import { BrandMark } from "../brand-mark";

type SkillGroup = keyof typeof profile.skills;

/** Top of the stack to the bottom: models down to the metal. */
const LAYERS: { group: SkillGroup; where: string }[] = [
  { group: "AI and ML", where: "in the model" },
  { group: "Cloud and DevOps", where: "across the fleet" },
  { group: "System Design", where: "across the cores" },
  { group: "Debug and Tools", where: "under the probe" },
  { group: "Languages", where: "in the source" },
  { group: "Protocols and Standards", where: "on the wire" },
  { group: "Firmware and Embedded", where: "on the metal" },
];

const GAP = 26; // px between slabs in the stack
const LIFT = 30; // extra px the active slab rises

/**
 * Capabilities: "silicon to models". Seven skill groups drawn as the layers of
 * a chip. The stack assembles as it scrolls in; pointing at a layer in the
 * list lifts its slab and lights its chips while the rest dim. Phones get an
 * accordion instead, with the first layer open.
 */
export function ApCapabilities() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  const slabZ = (i: number, on: number | null) => (LAYERS.length - 1 - i) * GAP + (on === i ? LIFT : 0);

  useMotionGSAP(
    ({ reduced }) => {
      const slabs = gsap.utils.toArray<HTMLElement>("[data-slab]", root.current);
      slabs.forEach((s, i) => gsap.set(s, { z: slabZ(i, null) }));
      if (reduced) return;
      gsap.from(slabs, {
        z: (i: number) => slabZ(i, null) + 260 + i * 40,
        opacity: 0,
        stagger: { each: 0.09, from: "end" },
        duration: 1.1,
        ease: "outExpo",
        scrollTrigger: { trigger: root.current, start: "top 70%", once: true },
      });
    },
    { scope: root },
  );

  const focus = (i: number | null) => {
    setActive(i);
    const slabs = gsap.utils.toArray<HTMLElement>("[data-slab]", root.current);
    slabs.forEach((s, j) => gsap.to(s, { z: slabZ(j, i), duration: 0.5, ease: "spring", overwrite: "auto" }));
  };

  return (
    <div ref={root}>
      {/* desktop: the stack beside the layer list */}
      <div className="hidden gap-16 lg:grid lg:grid-cols-12">
        <div className="col-span-5">
          <div className="sticky top-32 grid aspect-square place-items-center [perspective:1400px]">
            <div
              aria-hidden
              className="relative size-[min(19vw,270px)] [transform-style:preserve-3d] [transform:rotateX(58deg)_rotateZ(-38deg)]"
            >
              {LAYERS.map((l, i) => (
                <div
                  key={l.group}
                  data-slab
                  className={cn(
                    "ap-slab absolute inset-0 rounded-[10px] border transition-[background-color,border-color,box-shadow] duration-500",
                    active === i
                      ? "border-ember bg-[#2a050b]/95 shadow-[0_0_40px_rgba(240,40,60,0.45)]"
                      : active === null
                        ? "border-[rgba(255,80,100,0.32)] bg-[#0d0507]/90"
                        : "border-[rgba(255,80,100,0.14)] bg-[#0a0405]/85",
                  )}
                >
                  <span
                    className={cn(
                      "absolute inset-[14%] rounded-[6px] border transition-colors duration-500",
                      active === i ? "border-ember/70" : "border-[rgba(255,80,100,0.16)]",
                    )}
                  />
                  {i === 0 ? (
                    <BrandMark
                      className={cn(
                        "absolute top-[34%] left-[34%] size-[32%] transition-opacity duration-500",
                        active === null || active === 0 ? "opacity-90" : "opacity-30",
                      )}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        <ol className="col-span-7 divide-y divide-hairline border-y border-hairline" onMouseLeave={() => focus(null)}>
          {LAYERS.map((l, i) => (
            <li
              key={l.group}
              tabIndex={0}
              onMouseEnter={() => focus(i)}
              onFocus={() => focus(i)}
              onBlur={() => focus(null)}
              className={cn(
                "group grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)] gap-6 py-5 outline-none transition-opacity duration-500",
                active !== null && active !== i && "opacity-35",
              )}
            >
              <div>
                <h3 className={cn("font-headline text-[22px] leading-tight font-semibold tracking-[-0.015em] transition-colors duration-300", active === i ? "text-ember-text" : "text-ink")}>
                  {l.group}
                </h3>
                <p className="mt-1 font-mono text-[12px] text-ink-faint">{l.where}</p>
              </div>
              <Chips group={l.group} lit={active === i} />
            </li>
          ))}
        </ol>
      </div>

      {/* phones and tablets: an accordion of the same layers */}
      <div className="divide-y divide-hairline border-y border-hairline lg:hidden">
        {LAYERS.map((l, i) => (
          <details key={l.group} open={i === 0} className="group py-1">
            <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-headline text-[20px] leading-tight font-semibold text-ink group-open:text-ember-text">
                  {l.group}
                </span>
                <span className="mt-0.5 block font-mono text-[12px] text-ink-faint">{l.where}</span>
              </span>
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border border-hairline text-ink-muted transition-transform duration-300 group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="pb-5">
              <Chips group={l.group} lit={false} />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

function Chips({ group, lit }: { group: SkillGroup; lit: boolean }) {
  return (
    <ul className="flex flex-wrap content-start gap-1.5">
      {profile.skills[group].map((s) => (
        <li
          key={s.name}
          className={cn(
            "rounded-md border px-2.5 py-1 font-mono text-[12.5px] transition-colors duration-300",
            lit ? "border-ember-line bg-ember-soft text-ink" : "border-hairline bg-shell text-ink-muted",
          )}
        >
          {s.name}
        </li>
      ))}
    </ul>
  );
}

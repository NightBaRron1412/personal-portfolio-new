"use client";

import { useEffect, useState } from "react";
import { SECTIONS as PAGE_SECTIONS } from "../nav-data";
import { SECRETS, foundSecrets } from "@/lib/secrets";
import { cn } from "@/lib/utils";
import { useDocksHidden } from "../ds/use-docks";

const SECTIONS = [{ id: "home", label: "Intro" }, ...PAGE_SECTIONS];

/** Corner readout on large screens: Toronto time, current section, scroll depth. */
export function Hud() {
  const [time, setTime] = useState("");
  const [section, setSection] = useState(0);
  const [depth, setDepth] = useState(0);
  const [secrets, setSecrets] = useState(0);
  const docksHidden = useDocksHidden();

  useEffect(() => {
    const sync = () => setSecrets(foundSecrets().length);
    sync();
    window.addEventListener("secret:found", sync);
    window.addEventListener("secrets:reset", sync);
    return () => {
      window.removeEventListener("secret:found", sync);
      window.removeEventListener("secrets:reset", sync);
    };
  }, []);

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Toronto",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let height = 1;
    let tops: number[] = [];
    const update = () => {
      const y = window.scrollY;
      setDepth(Math.min(100, Math.max(0, Math.round(y * 100 / height))));
      setSection(Math.max(0, tops.filter((top) => top <= y).length - 1));
    };
    const measure = () => {
      const probe = window.innerHeight * 0.45;
      height = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      tops = SECTIONS.map(({ id }) => {
        const node = document.getElementById(id);
        return node ? window.scrollY + node.getBoundingClientRect().top - probe : Infinity;
      });
      update();
    };
    const resize = new ResizeObserver(measure);
    resize.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none fixed right-20 bottom-6 z-40 hidden items-center gap-4 px-3.5 py-2 font-mono text-[10.5px] tracking-[0.16em] text-ink-faint uppercase tabular-nums [text-shadow:0_1px_5px_black] transition-[opacity,transform] duration-500 lg:flex",
        docksHidden && "translate-y-3 opacity-0"
      )}
    >
      {secrets > 0 && (
        <span className="hidden min-[1680px]:inline">
          Secrets {secrets}/{SECRETS.length}
        </span>
      )}
      <span className="hidden min-[1680px]:inline">TOR {time}</span>
      <span className="text-ember-text">
        {String(section).padStart(2, "0")} / {String(SECTIONS.length - 1).padStart(2, "0")} ·{" "}
        {SECTIONS[section].label}
      </span>
      <span className="flex items-center gap-2">
        <span className="relative h-px w-16 bg-hairline-strong">
          <span className="absolute inset-y-0 left-0 bg-ember" style={{ width: `${depth}%` }} />
        </span>
        {String(depth).padStart(3, "0")}%
      </span>
    </div>
  );
}

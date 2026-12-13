"use client";

import { useEffect, useState } from "react";
import { NAV_LINKS } from "../nav-data";
import { SECRETS, foundSecrets } from "@/lib/secrets";

const SECTIONS = [{ id: "home", label: "Intro" }, ...NAV_LINKS];

/** Corner readout on large screens: Toronto time, current section, scroll depth. */
export function Hud() {
  const [time, setTime] = useState("");
  const [section, setSection] = useState(0);
  const [depth, setDepth] = useState(0);
  const [secrets, setSecrets] = useState(0);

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
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setDepth(max > 0 ? Math.round((window.scrollY / max) * 100) : 0);
      const probe = window.innerHeight * 0.45;
      let current = 0;
      SECTIONS.forEach((s, i) => {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= probe) current = i;
      });
      setSection(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed right-24 bottom-7 z-40 hidden items-center gap-4 font-mono text-[10.5px] tracking-[0.16em] text-ink-faint uppercase tabular-nums lg:flex"
    >
      {secrets > 0 && (
        <span>
          Secrets {secrets}/{SECRETS.length}
        </span>
      )}
      <span>TOR {time}</span>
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

"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

/** Paper ↔ carbon. A half-filled disc, so it reads as "theme" without an icon library. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={mounted ? `Switch to ${isDark ? "light" : "dark"} theme` : "Toggle theme"}
      className="inline-flex h-11 w-11 items-center justify-center text-ink-2 hover:text-ink"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="transition-transform duration-500 ease-out" style={{ transform: `rotate(${isDark ? 180 : 0}deg)` }}>
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.25" />
        <path d="M8 1a7 7 0 0 1 0 14z" fill="currentColor" />
      </svg>
    </button>
  );
}

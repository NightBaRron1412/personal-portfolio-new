"use client";

import { ArrowUp } from "lucide-react";
import { scrollToId } from "@/lib/utils";
import { BrandMark } from "./brand-mark";

export function Footer() {
  return (
    <footer className="flex items-center justify-between gap-3 py-7 font-mono text-xs text-ink-muted">
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("terminal:open"))}
        className="flex items-center gap-2 hover:text-ink"
      >
        <BrandMark signature className="size-12" />
        <span>© {new Date().getFullYear()} Amir Shetaia</span>
        <span className="sr-only">Open a terminal</span>
      </button>
      <span className="hidden sm:block">Toronto, Canada</span>
      <button
        type="button"
        onClick={() => scrollToId("home")}
        className="inline-flex min-h-11 items-center gap-1.5 hover:text-ink"
      >
        Back to top <ArrowUp size={15} aria-hidden />
      </button>
    </footer>
  );
}

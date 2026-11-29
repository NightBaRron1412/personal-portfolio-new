"use client";

import { useState } from "react";

export function CopyButton({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<"idle" | "done" | "fail">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("fail");
    }
    setTimeout(() => setState("idle"), 1800);
  };
  return (
    <button type="button" onClick={copy} className={`label inline-flex min-h-11 items-center text-ink hover:text-signal ${className}`}>
      <span aria-live="polite">{state === "done" ? "Copied" : state === "fail" ? "Couldn’t copy" : label}</span>
    </button>
  );
}

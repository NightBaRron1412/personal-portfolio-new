"use client";

import { useEffect, useState } from "react";
import { SECRETS, findSecret, foundSecrets, type SecretFound } from "@/lib/secrets";

const SHARINGAN = [
  "       .-''''''-.",
  "     .'  .-''-.  '.",
  "    /  ●/  __  \\●  \\",
  "   |   |  (◉)   |   |",
  "    \\   \\  ‾‾  /   /",
  "     '.  '-..-' ● .'",
  "       '-......-'",
].join("\n");

/**
 * Announces each secret as it's found, and leaves a note for whoever opens
 * DevTools: calling sharingan() there is a secret of its own.
 */
export function Secrets() {
  const [toast, setToast] = useState<{ key: number; text: string; sub: string } | null>(null);

  useEffect(() => {
    let timer = 0;
    const show = (text: string, sub: string) => {
      setToast({ key: Date.now(), text, sub });
      clearTimeout(timer);
      timer = window.setTimeout(() => setToast(null), 3400);
    };
    const onFound = (e: Event) => {
      const d = (e as CustomEvent<SecretFound>).detail;
      if (d.count === d.total)
        show(`All ${d.total} secrets found`, "The eye at the top has changed.");
      else show(`Secret ${d.count} of ${d.total}`, d.label);
    };
    window.addEventListener("secret:found", onFound);

    // the DevTools note
    const w = window as unknown as Record<string, unknown>;
    w.sharingan = () => {
      const first = findSecret("console");
      return first
        ? `Sharingan awakened. ${foundSecrets().length} of ${SECRETS.length} secrets found. Press \` for a shell.`
        : "Already awake. Press ` on the page for a shell.";
    };
    console.log(
      `%c${SHARINGAN}\n%cYou read consoles. So do I: I write GPU drivers for ROCm at AMD.\n%cType sharingan() here, or press \` on the page for a shell.`,
      "color:#f0182e;font-family:monospace;line-height:1.1",
      "color:#e9e4e4;font:600 13px/1.6 system-ui,sans-serif",
      "color:#9a8f91;font:12px/1.6 monospace"
    );
    return () => {
      clearTimeout(timer);
      window.removeEventListener("secret:found", onFound);
      delete w.sharingan;
    };
  }, []);

  if (!toast) return null;
  return (
    <div
      key={toast.key}
      role="status"
      className="ap-secret-toast pointer-events-none fixed bottom-5 left-1/2 z-[95] -translate-x-1/2 rounded-full border border-ember-line bg-[#0b0607]/92 px-5 py-2.5 font-mono text-[11.5px] tracking-[0.14em] whitespace-nowrap text-ink uppercase shadow-[0_18px_50px_-18px_rgba(240,24,46,0.6)] backdrop-blur-md"
    >
      <span className="text-ember-text">◉</span> {toast.text}{" "}
      <span className="text-ink-faint">· {toast.sub}</span>
    </div>
  );
}

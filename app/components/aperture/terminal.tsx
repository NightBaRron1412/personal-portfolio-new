"use client";

import { Suspense, lazy, useEffect, useState } from "react";
import { findSecret } from "@/lib/secrets";

const Panel = lazy(() => import("./terminal-panel"));

/**
 * The hidden shell. Opens on the backtick key (anywhere outside a text field),
 * from the blinking prompt in the footer, or from DevTools; the panel itself
 * is only downloaded the first time it opens.
 */
export function Terminal() {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const show = () => {
      setLoaded(true);
      setOpen(true);
      findSecret("shell");
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "`" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      show();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("terminal:open", show);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("terminal:open", show);
    };
  }, []);

  if (!loaded) return null;
  return (
    <Suspense fallback={null}>
      <Panel open={open} onClose={() => setOpen(false)} />
    </Suspense>
  );
}

"use client";

import { useEffect, useState } from "react";

/**
 * Debug aid for the phone crash: `?pad=9000` adds that many empty pixels at
 * the end of the page, to test whether page length alone sets it off.
 * Renders nothing without the parameter.
 */
export function DebugPad() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const v = Number(new URLSearchParams(window.location.search).get("pad"));
    if (v > 0) setH(Math.min(v, 40000));
  }, []);
  return h ? <div aria-hidden style={{ height: h }} /> : null;
}

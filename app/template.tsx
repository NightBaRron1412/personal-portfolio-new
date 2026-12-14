"use client";

import { ReactNode, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Route change fade, in CSS (no animation library on the first load). The page
 * the visitor arrived on doesn't fade; pages reached by navigating do. Reduced
 * motion is handled in globals.css.
 */
export default function Template({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [landing] = useState(pathname);

  return (
    <div key={pathname} className={pathname !== landing ? "ap-route-in" : undefined}>
      {children}
    </div>
  );
}

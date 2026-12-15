"use client";

import type { ReactNode } from "react";
import { Toaster } from "react-hot-toast";
import { ThemeProvider } from "next-themes";
import { MotionProvider } from "./motion-provider";

type ProvidersProps = {
  children: ReactNode;
};

export function Providers({ children }: ProvidersProps) {
  // Dark only until the daylight theme (phase 5) exists; the toggle is hidden meanwhile.
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark">
      <MotionProvider>{children}</MotionProvider>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: "var(--bg-secondary)",
            color: "var(--text-primary)",
            border: "1px solid var(--border-subtle)"
          }
        }}
      />
    </ThemeProvider>
  );
}

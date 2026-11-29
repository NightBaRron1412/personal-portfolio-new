import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./data/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    screens: { sm: "640px", md: "768px", lg: "1024px", xl: "1280px", "2xl": "1536px" },
    extend: {
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"]
      },
      colors: {
        paper: { DEFAULT: "var(--paper)", 2: "var(--paper-2)" },
        ink: { DEFAULT: "var(--ink)", 2: "var(--ink-2)", 3: "var(--ink-3)" },
        rule: "var(--rule)",
        signal: { DEFAULT: "var(--signal)", ink: "var(--signal-ink)" }
      },
      maxWidth: { page: "88rem", prose: "38rem" },
      transitionTimingFunction: { out: "cubic-bezier(.2,.7,.1,1)" }
    }
  },
  plugins: []
};

export default config;

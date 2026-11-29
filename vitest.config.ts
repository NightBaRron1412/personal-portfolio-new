import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // mirrors tsconfig "@/lib/*", "@/data/*" so route tests can import what routes import
  resolve: { alias: [{ find: /^@\/(lib|data)\//, replacement: fileURLToPath(new URL("./$1/", import.meta.url)) }] },
  test: {
    // Unit tests only — Playwright e2e specs live in ./e2e and run separately.
    include: ["lib/**/*.test.ts", "data/**/*.test.ts", "app/**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    environment: "node",
  },
});

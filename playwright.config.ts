import { defineConfig, devices } from "@playwright/test";

// Port is configurable (default 3000) so the suite can run on a free port when
// 3000 is occupied: `PORT=3100 pnpm exec playwright test`.
const port = process.env.PORT ? Number(process.env.PORT) : 3000;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30000,
  retries: 0,
  // CI runners have 2 cores and no GPU: parallel workers starve the WebGL
  // pages and the suite times out at random. One worker keeps it stable.
  workers: process.env.CI ? 1 : undefined,
  use: {
    baseURL,
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"] },
    },
    {
      name: "mobile-webkit",
      use: { ...devices["iPhone 13"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
  ],
  // Run against the production build — it serves instantly, whereas `next dev`
  // cold-compiles this heavy page on first request and trips the timeouts.
  webServer: {
    command: `pnpm build && pnpm exec next start -p ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180000,
  },
});

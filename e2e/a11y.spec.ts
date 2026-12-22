import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The plan's bar: zero axe violations (WCAG 2.x A and AA) on the home page and a
// case study. Reduced motion is on so every section shows its final state, and
// the page is scrolled through so the sections that mount near the screen exist.
test.describe("Accessibility (axe)", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const path of ["/", "/work/amdgpu", "/work/deepparse"]) {
    test(`no axe violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForSelector("main");
      for (let i = 0; i < 30; i++) {
        const done = await page.evaluate(() => {
          window.scrollBy(0, window.innerHeight);
          return window.innerHeight + window.scrollY >= document.body.scrollHeight - 4;
        });
        await page.waitForTimeout(150);
        if (done) break;
      }
      await page.waitForTimeout(800);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      // name every offending element (up to 15 per rule) so a CI failure says what to fix
      const summary = results.violations.map((v) => {
        const nodes = v.nodes
          .slice(0, 15)
          .map((n) => `    ${n.target.join(" ")} :: ${(n.failureSummary ?? "").split("\n")[1]?.trim() ?? ""}`)
          .join("\n");
        return `${v.id} (${v.impact}): ${v.nodes.length} node(s)\n${nodes}`;
      });
      expect(summary).toEqual([]);
    });
  }
});

import { test, expect } from "@playwright/test";

test.describe("Eye lab", () => {
  test("renders the eye, is hidden from search, and responds to controls", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/lab/eye");

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();
    // decorative: the wrapper is hidden from assistive tech
    await expect(page.locator("[aria-hidden] canvas").first()).toBeAttached();

    // WebGL must come up (or report unsupported), never stay "starting"
    await expect(page.getByTestId("eye-stats")).toHaveText(/webgl|static|unsupported/, { timeout: 15000 });

    // CI renders WebGL in software, so pause the loop first to keep the page responsive.
    // Eye changes still draw a frame while paused.
    test.slow();
    await page.getByRole("button", { name: "[P] Pause" }).click();
    await expect(page.getByRole("button", { name: "[P] Resume" })).toBeVisible();

    await page.getByRole("button", { name: "Byakugan" }).click();
    await expect(page.getByTestId("eye-index")).toHaveText(/08 \/ 14 · Byakugan · held/);

    // shortcuts are ignored while a control has focus
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("eye-index")).toHaveText(/08 \/ 14/);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("eye-index")).toHaveText(/09 \/ 14 · Tenseigan/);

    await page.keyboard.press("Space");
    await expect(page.getByTestId("eye-index")).toHaveText(/cycling/);

    expect(errors).toEqual([]);
  });

  test("shows a still frame with reduced motion", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/lab/eye");
    await expect(page.getByTestId("eye-stats")).toHaveText(/static|unsupported/, { timeout: 15000 });
    await context.close();
  });
});

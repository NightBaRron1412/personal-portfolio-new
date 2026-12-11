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

    // WebGL or the static fallback must come up, never stay "starting"
    await expect(page.getByTestId("eye-stats")).toHaveText(/webgl|static|fallback/, { timeout: 15000 });

    await page.getByRole("button", { name: /GPU drivers/ }).click();
    await expect(page.getByText("04 / 04 · GPU drivers")).toBeVisible();
    // shortcuts are ignored while a control has focus
    await page.keyboard.press("e");
    await expect(page.getByText("04 / 04 · GPU drivers")).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("e");
    await expect(page.getByText("01 / 04 · Embedded")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("shows a still frame with reduced motion", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/lab/eye");
    await expect(page.getByTestId("eye-stats")).toHaveText(/static|fallback/, { timeout: 15000 });
    await context.close();
  });
});

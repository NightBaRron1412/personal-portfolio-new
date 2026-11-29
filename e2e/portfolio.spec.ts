import { test, expect } from "@playwright/test";

const SECTIONS = ["work", "research", "path", "recognition", "voices", "off-the-clock", "contact"];

test.describe("Portfolio", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("main", { timeout: 10000 });
  });

  test("hero states who and what", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Amir Shetaia");
    await expect(page.locator("h1")).toContainText("the same way twice");
    await expect(page.getByText("GPU drivers").first()).toBeVisible();
  });

  test("Fig. 1 computes real, differing sums and re-runs on demand", async ({ page }) => {
    const parallel = page.getByRole("list", { name: "Results with a dynamic schedule" }).locator("li");
    const fixed = page.getByRole("list", { name: "Results with a deterministic schedule" }).locator("li");
    await expect(parallel).toHaveCount(6);
    const fixedValues = await fixed.allTextContents();
    expect(new Set(fixedValues).size).toBe(1);
    expect(new Set(await parallel.allTextContents()).size).toBeGreaterThan(1);
    await page.getByRole("button", { name: /run again/i }).click();
    expect(new Set(await fixed.allTextContents())).toEqual(new Set(fixedValues));
  });

  test("all sections are present in the DOM", async ({ page }) => {
    for (const id of SECTIONS) await expect(page.locator(`#${id}`)).toBeAttached();
  });

  test("nav links scroll to their section", async ({ page }, testInfo) => {
    if (testInfo.project.name.startsWith("mobile")) {
      await page.getByRole("button", { name: "Menu" }).click();
      await page.locator("#mobile-nav").getByRole("link", { name: "Work", exact: true }).click();
    } else {
      await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Work", exact: true }).click();
    }
    await page.waitForTimeout(900);
    const top = await page.evaluate(() => document.getElementById("work")!.getBoundingClientRect().top);
    expect(top).toBeGreaterThan(-50);
    expect(top).toBeLessThan(400);
  });

  test("theme toggle switches the html class", async ({ page }) => {
    const isDark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
    const before = await isDark();
    await page.getByRole("button", { name: /switch to .* theme/i }).first().click();
    await expect.poll(isDark).not.toBe(before);
  });

  test("flagship and archive projects are listed", async ({ page }) => {
    for (const name of ["OptVerse", "DeepParse", "VehiPlus"]) {
      await expect(page.getByRole("heading", { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Money Dashboard" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recipe Box" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Repository/ }).first()).toBeVisible();
  });

  test("case study pages open, render, and link onward", async ({ page }) => {
    await page.getByRole("link", { name: /Read the case study.*DeepParse/ }).click();
    await expect(page).toHaveURL(/\/work\/deepparse$/);
    await expect(page.locator("h1")).toHaveText("DeepParse");
    await expect(page.getByRole("heading", { name: /Approach/ })).toBeVisible();
    await page.getByRole("navigation", { name: "More work" }).getByRole("link").click();
    await expect(page).toHaveURL(/\/work\/vehiplus$/);
  });

  test("career chapters expand to show role details", async ({ page }) => {
    const role = page.locator("#path summary", { hasText: "R&D Software Engineer" });
    await role.scrollIntoViewIfNeeded();
    await role.click();
    await expect(page.getByText(/up to 40% performance improvement/).first()).toBeVisible();
  });

  test("contact form exposes the expected fields and validates", async ({ page }) => {
    await page.locator("#contact").scrollIntoViewIfNeeded();
    await expect(page.getByPlaceholder("Your name")).toBeVisible();
    await expect(page.getByPlaceholder("you@example.com")).toBeVisible();
    await expect(page.getByPlaceholder("What are you working on?")).toBeVisible();
    await page.getByRole("button", { name: /^Send/ }).click();
    await expect(page.getByText("Name must be at least 2 characters")).toBeVisible();
  });

  test("page loads without critical console errors or failed requests", async ({ page }) => {
    const errors: string[] = [];
    const failed: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("response", (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
    await page.goto("/");
    await page.waitForTimeout(1500);
    const ignore = (s: string) => /favicon|spotify|github|_vercel|insights|Failed to load resource/.test(s);
    expect(errors.filter((e) => !ignore(e))).toHaveLength(0);
    expect(failed.filter((f) => !ignore(f))).toHaveLength(0);
  });

  test("game covers render with their store links", async ({ page }) => {
    const games = page.locator("#off-the-clock");
    await games.scrollIntoViewIfNeeded();
    const cover = games.locator('img[alt="The Witcher 3: Wild Hunt cover"]');
    await expect(cover).toHaveJSProperty("complete", true);
    await expect(games).toContainText("EA SPORTS FC 27");
    await expect(games.locator('a[href="https://store.steampowered.com/app/4080220"]').first()).toBeVisible();
  });

  test("skip-to-content is the first focusable element", async ({ page }, testInfo) => {
    if (testInfo.project.name.includes("webkit")) {
      const first = await page.evaluate(
        () => document.querySelector('a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])')?.textContent ?? ""
      );
      expect(first).toMatch(/skip to content/i);
    } else {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.textContent ?? "")).toMatch(/skip to content/i);
    }
  });

  test("unknown routes render the 404 page", async ({ page }) => {
    await page.goto("/this-route-does-not-exist");
    await expect(page.getByText("Error 404")).toBeVisible();
    await expect(page.getByText(/signal lost/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /back to home/i })).toBeVisible();
  });

  test("no axe-detectable accessibility violations on home and a case study", async ({ page }) => {
    for (const path of ["/", "/work/optverse"]) {
      await page.goto(path);
      await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
      // reveal everything so contrast is checked on final colours, not mid-fade
      await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.setAttribute("data-reveal", "in")));
      await page.waitForTimeout(800);
      const violations = await page.evaluate(async () => {
        // @ts-expect-error injected global
        const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] });
        return r.violations.map((v: { id: string; nodes: unknown[] }) => `${v.id} (${v.nodes.length})`);
      });
      expect(violations, path).toEqual([]);
    }
  });
});

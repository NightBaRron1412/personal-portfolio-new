import { test, expect, type Page } from "@playwright/test";

const SECTIONS = [
  "about",
  "skills",
  "work",
  "experience",
  "education",
  "signals",
  "testimonials",
  "games",
  "contact",
];

/**
 * On touch devices a section far from the screen renders only its heading
 * (SmoothScroll culls it to save phone memory), so bring it near first.
 */
async function reach(page: Page, id: string) {
  const section = page.locator(`#${id}`);
  await section.evaluate((el) => el.scrollIntoView({ behavior: "instant", block: "start" }));
  await expect(section).not.toHaveAttribute("data-cull", "", { timeout: 10000 });
}

test.describe("Portfolio", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("main", { timeout: 10000 });
  });

  test("hero renders name and value proposition", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Amir Shetaia");
    await expect(page.getByText("GPU drivers").first()).toBeVisible();
  });

  test("all sections are present in the DOM", async ({ page }) => {
    for (const id of SECTIONS) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
  });

  test("nav links scroll to their section", async ({ page, isMobile }) => {
    if (isMobile) {
      await page.getByRole("button", { name: "Open menu", exact: true }).click();
      await page.getByRole("button", { name: "03 Work", exact: true }).click();
    } else {
      await page.getByRole("button", { name: "Work", exact: true }).first().click();
    }
    // Navigation plays the ~1s genjutsu transition first, and slow CI runners stretch it, so poll.
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            // the jump lands on the section's title row, just under the fixed nav
            const el = document.querySelector("#work [data-section-head]");
            if (!el) return false;
            const top = el.getBoundingClientRect().top;
            return top > 40 && top < 200;
          }),
        { timeout: 10000 },
      )
      .toBe(true);
  });

  test("the page stays dark and offers no theme switch until the daylight theme exists", async ({ page }) => {
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByRole("button", { name: /switch to .* theme/i })).toHaveCount(0);
  });

  test("counters never show a negative number", async ({ page }) => {
    for (let y = 0; y < 6; y++) {
      // scroll in the page itself: a wheel event can wait on a busy main thread on a GPU-less runner
      await page.evaluate(() => window.scrollBy(0, 900));
      await page.waitForTimeout(120);
      const negatives = await page.evaluate(() =>
        [...document.querySelectorAll(".num, [data-num]")]
          .map((n) => n.textContent ?? "")
          .filter((t) => /^-\d/.test(t.trim()))
      );
      expect(negatives).toEqual([]);
    }
  });

  test("About backtrace prints the career, today first", async ({ page }) => {
    await reach(page, "about");
    const trace = page.getByRole("list", { name: "Career, newest first" });
    await trace.scrollIntoViewIfNeeded();
    const frames = trace.getByRole("listitem");
    await expect(frames).toHaveCount(7);
    await expect(frames.first()).toContainText("rocm::amdgpu_driver() at AMD");
    await expect(frames.last()).toContainText("main() at Mansoura");
  });

  test("featured and additional projects are listed", async ({ page }) => {
    await reach(page, "work");
    await expect(page.getByRole("heading", { name: /AMDGPU/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /DeepParse/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /VehiPlus/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Money Dashboard" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recipe Box" })).toBeVisible();
  });

  test("each case study figure states what it proves", async ({ page }) => {
    await reach(page, "work");
    const work = page.locator("#work");
    await expect(work.locator("figure figcaption")).toHaveCount(4);
    await expect(work.locator("figure figcaption").first()).toContainText("clears the buffer to zero");
    await expect(work.locator("figure figcaption").nth(1)).toContainText("bit for bit");
    await expect(work.getByRole("link", { name: /Read the case study/ })).toHaveCount(4);
  });

  test("contact form exposes the expected fields", async ({ page }) => {
    // Contact mounts as it nears the screen and its code loads then, so give a slow
    // runner time, and scroll again once the real section has replaced its placeholder
    await page.locator("#contact").scrollIntoViewIfNeeded();
    await expect(page.getByPlaceholder("Your name")).toBeAttached({ timeout: 15_000 });
    await page.getByPlaceholder("Your name").scrollIntoViewIfNeeded();
    await expect(page.getByPlaceholder("Your name")).toBeVisible();
    await expect(page.getByPlaceholder("you@example.com")).toBeVisible();
    await expect(page.getByPlaceholder("What are you working on?")).toBeVisible();
  });

  test("page loads without critical console errors", async ({ page }) => {
    const errors: string[] = [];
    const failedResponses: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400) {
        failedResponses.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.goto("/");
    await page.waitForSelector("main", { timeout: 30000 });
    await page.waitForTimeout(1500);
    const critical = errors.filter(
      (e) =>
        !e.includes("Failed to load resource") &&
        !e.includes("favicon") &&
        !e.includes("spotify") &&
        !e.includes("github") &&
        // Vercel Analytics/Speed-Insights scripts only exist on Vercel; they
        // 404 / fail MIME locally but are fine once deployed.
        !e.includes("_vercel") &&
        !e.includes("insights")
    );
    expect(critical).toHaveLength(0);
    const criticalResponses = failedResponses.filter(
      (entry) =>
        !entry.includes("/api/spotify") &&
        !entry.includes("/api/github") &&
        !entry.includes("/_vercel/")
    );
    expect(criticalResponses).toHaveLength(0);
  });

  test("project cards link to their GitHub repositories", async ({ page }) => {
    await page.locator("#work").scrollIntoViewIfNeeded();
    const code = page.locator("#work").getByRole("link", { name: /^Code/ }).first();
    await expect(code).toBeVisible();
    await expect(code).toHaveAttribute("href", /github\.com\/NightBaRron1412\//);
  });

  test("archive filter narrows the project list", async ({ page }) => {
    await reach(page, "work");
    const archive = page.locator("#work");
    const systems = archive.getByRole("button", { name: "Systems" });
    // a click before hydration does nothing: wait until the filter is live
    await expect(archive.getByRole("group", { name: "Filter projects" })).toHaveAttribute("data-ready", "true", { timeout: 20000 });
    // Center the pinned story, not the filter's initial position behind
    // the last case study. Verify the archive has fully taken the screen.
    await archive.locator("[data-archive]").evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" })
    );
    await expect(archive.locator("[data-arc-stage]")).toHaveCSS("opacity", "1");
    // on slow runners the first tap can land while the archive is still flying in: retry it
    await expect(async () => {
      await systems.click();
      await expect(systems).toHaveAttribute("aria-pressed", "true", { timeout: 2000 });
    }).toPass({ timeout: 15000 });
    await expect(archive.getByRole("heading", { name: "ATmega32-CTOS" })).toBeVisible();
    await expect(archive.getByRole("heading", { name: "Money Dashboard" })).toBeHidden();
    await archive.getByRole("button", { name: "All" }).click();
    await expect(archive.getByRole("heading", { name: "Money Dashboard" })).toBeVisible();
  });

  test("case study pages render and link onward", async ({ page }) => {
    await page.goto("/work/deepparse");
    await expect(page.getByRole("heading", { level: 1, name: "DeepParse" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "The approach" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Next: VehiPlus/ })).toHaveAttribute("href", "/work/vehiplus");
  });

  test("the AMDGPU case study links both merged commits", async ({ page }) => {
    await page.goto("/work/amdgpu");
    await expect(page.getByRole("heading", { name: "The second patch" })).toBeVisible();
    // the replay starts on the bug, and the patch turns the crash into a clean handshake
    const replay = page.getByRole("group", { name: "Replay the allocation" });
    await expect(page.getByText("The handshake breaks and RCCL crashes")).toBeVisible();
    await replay.getByRole("button", { name: "With the patch" }).click();
    await expect(page.getByText("The handshake completes")).toBeVisible();
    await expect(page.getByText("The handshake breaks and RCCL crashes")).toHaveCount(0);
    for (const hash of ["ad52d61d82181dbdb7f05826de38352d5e550cc2", "2c34c7b88ba4f04b3a862fac879bfd8567f06541"]) {
      await expect(page.locator(`a[href$="?id=${hash}"]`)).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test("game covers finish loading before their cards reveal", async ({ page }) => {
    // a reload plus a held cover: on a cold CI runner this alone can pass 30s
    test.setTimeout(60000);
    let releaseCover!: () => void;
    const coverHeld = new Promise<void>((resolve) => {
      releaseCover = resolve;
    });
    await page.route("**/images/games/witcher3.jpg", async (route) => {
      await coverHeld;
      await route.continue();
    });
    // the cover grid is the reduced-motion shelf; with motion the games turn on a ring
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload({ waitUntil: "domcontentloaded" });

    const games = page.locator("#games");
    await reach(page, "games");
    const firstCard = games.locator(".game-reveal").first();
    // scroll with the DOM call: Playwright's helper first waits for the box to
    // hold still, and on a slow runner the page above is still settling
    await expect(firstCard).toBeAttached({ timeout: 20000 });
    await firstCard.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(firstCard).toHaveAttribute("data-reveal", "");

    releaseCover();
    // the page above can still grow and push the card off screen (its lazy
    // cover then never starts), so keep it in view until the cover is in
    const cover = firstCard.locator('img[alt="The Witcher 3: Wild Hunt cover"]');
    await expect(async () => {
      await firstCard.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await expect(cover).toHaveJSProperty("complete", true, { timeout: 2000 });
    }).toPass({ timeout: 20000 });
    await expect(firstCard).toHaveAttribute("data-reveal", "in");
    await expect
      .poll(() => firstCard.evaluate((card) => Number(getComputedStyle(card).opacity)))
      .toBeGreaterThan(0.1);
    await expect(games).toContainText("Now playing EA SPORTS FC 27");
    await expect(games.locator('a[href="https://store.steampowered.com/app/4080220"]')).toHaveCount(
      1
    );
  });

  test("the game shelf turns to the next game as you scroll", async ({ page }) => {
    // The pinned scenes take over from the server's lists on hydration and
    // change the page height; a jump made before that lands inside the shelf.
    await expect(page.locator("html")).toHaveAttribute("data-seams", "");
    await reach(page, "games");
    const games = page.locator("#games");
    const shelf = games.getByRole("list", { name: "Games" });
    await shelf.scrollIntoViewIfNeeded();
    const title = games.locator("[aria-live] h3");
    await expect(title).toHaveText("The Witcher 3: Wild Hunt");
    // keep scrolling in small steps until the shelf turns (slow runners lag the scrub)
    await expect(async () => {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.25));
      await expect(title).not.toHaveText("The Witcher 3: Wild Hunt", { timeout: 1500 });
    }).toPass({ timeout: 20000 });
    await expect(games.locator('a[href="https://store.steampowered.com/app/4080220"]')).toHaveCount(1);
  });

  test("skip-to-content is the first focusable element", async ({ page }, testInfo) => {
    if (testInfo.project.name.includes("webkit")) {
      const firstFocusable = await page.evaluate(() => {
        const selector =
          'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
        return document.querySelector(selector)?.textContent ?? "";
      });
      expect(firstFocusable).toMatch(/skip to content/i);
    } else {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => document.activeElement?.textContent ?? "");
      expect(focused).toMatch(/skip to content/i);
    }
  });

  test("unknown routes render the 404 page", async ({ page }) => {
    await page.goto("/this-route-does-not-exist");
    await expect(page.getByText("404").first()).toBeVisible();
    await expect(page.getByText(/signal lost/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /back to home/i })).toBeVisible();
  });
});

test("Games dissolves into a stationary, feathered Contact scene in both directions", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("html[data-seams]");
  await reach(page, "games");
  const contact = page.locator("#contact");
  const ridge = contact.locator(".ap-ridge > div");
  const signoff = contact.locator(".ap-signoff");
  const games = page.locator("#games [data-dive-out]");
  let anchor: number | undefined;
  for (const progress of [0.72, 0.95, 0.72]) {
    await contact.evaluate((el, p) => {
      const top = el.getBoundingClientRect().top + scrollY - (1 - p) * innerHeight;
      scrollTo({ top, behavior: "instant" });
    }, progress);
    await expect(games).toHaveCSS("opacity", "0");
    await expect(ridge).toHaveCSS("mask-image", /linear-gradient/);
    await expect(ridge).toHaveCSS("opacity", "1");
    await expect.poll(() => signoff.evaluate(el => Number(getComputedStyle(el).opacity) === 1))
      .toBe(progress > 0.9);
    const y = await signoff.evaluate(el => el.getBoundingClientRect().top);
    anchor ??= y;
    expect(Math.abs(y - anchor)).toBeLessThan(1);
    expect(Math.abs(await ridge.evaluate(el => el.getBoundingClientRect().top))).toBeLessThan(1);
  }
});

test("Contact animates the photo in place and releases its bitmap for reduced motion", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("html[data-seams]");
  await reach(page, "contact");
  const photo = page.locator(".ap-ridge canvas");
  await expect(photo).toHaveAttribute("data-live", "");
  const sample = () => photo.evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const pixels = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
    let ink = 0;
    for (let i = 3; i < pixels.length; i += 4) ink += pixels[i];
    return { area: width * height, ink };
  });
  const first = await sample();
  expect(first.area).toBeLessThanOrEqual(560000);
  expect(first.ink).toBeGreaterThan(0);
  await expect.poll(async () => {
    const next = await sample();
    return next.area === first.area && next.ink > 0 && next.ink !== first.ink;
  }).toBe(true);
  await page.getByRole("button", { name: "Reduce motion" }).click();
  await expect(photo).toHaveAttribute("width", "0");
  await expect(photo).not.toHaveAttribute("data-live", "");
  await expect(page.locator(".ap-ridge > div")).toHaveCSS("background-image", /moon-ridge/);
});

test("About closes around the visible pupil before traveling to Skills, in both directions", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("html[data-seams]");
  await reach(page, "about");
  const stage = page.locator("[data-ab-stage]");
  const photo = stage.locator("[data-portrait] > div");
  for (const progress of [0.42, 0.6, 0.42, 0]) {
    await page.locator("[data-about-runway]").evaluate((el, p) => {
      const height = el.querySelector<HTMLElement>("[data-ab-stage]")!.offsetHeight;
      scrollTo({ top: el.getBoundingClientRect().bottom + scrollY - (1 - p) * height, behavior: "instant" });
    }, progress);
    await expect(stage).toHaveCSS("opacity", progress === 0.6 ? "0" : "1");
    await expect(photo).toHaveCSS("mask-image", progress === 0.42 ? /radial-gradient/ : "none");
  }
});

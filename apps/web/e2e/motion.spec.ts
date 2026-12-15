import { expect, test, type Page } from "@playwright/test";

import { en } from "../src/lib/i18n/messages/en";
import { km } from "../src/lib/i18n/messages/km";
import { Seed } from "./support/seed";
import { requireApi } from "./support/ui";

// CHORE-036: card hover highlight, hero spotlight, owner bento tilt, flipping place names. TC-116 (axe and 320 px reflow
// of `/` and `/restaurants`, en and km) runs with these on the page, so it covers their contrast and reflow.
const catalogs = { en, km };
const LOCALES = ["en", "km"] as const;

test.beforeEach(async ({ page }) => requireApi(page));

/** The word the heading shows now: the visible, aria-hidden one in orange. */
const shown = (page: Page) => page.locator("h1 span[aria-hidden='true'].text-orange-400").first().innerText();
const box = async (page: Page) => {
  const b = (await page.locator("h1").boundingBox())!;
  return `${Math.round(b.width)}x${Math.round(b.height)}`;
};

for (const locale of LOCALES) {
  const t = catalogs[locale];

  test(`TC-116: the hero place name flips, keeps one heading size and one accessible name, and can be paused (${locale})`, async ({
    page,
  }) => {
    await page.goto(`/${locale}`);
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    // Khmer has no spaces, but the name is built from separate boxes, so allow one at the place name.
    const place = t.home.titlePlace;
    const at = t.home.title.lastIndexOf(place);
    const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const name = new RegExp(`^${escape(t.home.title.slice(0, at))}\\s?${escape(place)}${escape(t.home.title.slice(at + place.length))}$`);
    await expect(h1).toHaveAccessibleName(name);
    const pause = page.getByRole("button", { name: t.home.flip.pause });
    await expect(pause).toBeVisible();

    // It flips by itself, and the heading never changes size (no layout jump) or name.
    const first = await shown(page);
    const sizes = new Set<string>();
    const seen = new Set<string>([first]);
    for (let i = 0; i < 14; i++) {
      sizes.add(await box(page));
      seen.add(await shown(page));
      await page.waitForTimeout(350);
    }
    expect(seen.size).toBeGreaterThan(1);
    expect([...sizes]).toHaveLength(1);
    await expect(h1).toHaveAccessibleName(name);

    // WCAG 2.2.2: the button stops it, says so, and starts it again. It works from the keyboard.
    await pause.focus();
    await page.keyboard.press("Enter");
    const play = page.getByRole("button", { name: t.home.flip.play });
    await expect(play).toBeVisible();
    await page.waitForTimeout(700); // let a transition in progress finish
    const held = await shown(page);
    await page.waitForTimeout(4200);
    expect(await shown(page)).toBe(held);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: t.home.flip.pause })).toBeVisible();
    await expect.poll(() => shown(page), { timeout: 6000 }).not.toBe(held);
  });

  test(`TC-116: the owner benefits are a bento grid and lean toward the pointer (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}`);
    const tiles = page.locator("section[aria-labelledby=owner-heading] ul[aria-labelledby=why-heading] > li");
    await expect(tiles).toHaveCount(3);
    await tiles.first().scrollIntoViewIfNeeded();
    // The first tile is the large one when the screen is wide.
    const viewport = page.viewportSize()!;
    if (viewport.width >= 1024) {
      const [big, small] = await Promise.all([tiles.nth(0).boundingBox(), tiles.nth(1).boundingBox()]);
      expect(big!.height).toBeGreaterThan(small!.height * 1.5);
    }
    // Mouse only: a tilt appears while the pointer is over a tile and goes when it leaves.
    const card = tiles.nth(1).locator(".tilt");
    const b = (await card.boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.1);
    await page.mouse.move(b.x + b.width * 0.92, b.y + b.height * 0.12);
    const tilt = await card.evaluate((el) => el.style.getPropertyValue("--tilt-y"));
    if (!(await page.evaluate(() => matchMedia("(pointer: coarse)").matches))) {
      expect(parseFloat(tilt)).toBeGreaterThan(0);
    }
    await page.mouse.move(0, 0);
    await expect.poll(() => card.evaluate((el) => el.style.getPropertyValue("--tilt-y"))).toBe("0deg");
  });

  test(`TC-116: a highlight follows the pointer over restaurant cards on the home page and the list (${locale})`, async ({
    page,
    request,
  }) => {
    // Phones get a swipe row and no highlight (see mobile.spec.ts).
    test.skip(page.viewportSize()!.width < 640, "no highlight below 640 px");
    await new Seed(request).bookable();
    for (const path of [`/${locale}`, `/${locale}/restaurants`]) {
      await page.goto(path);
      const cards = page.locator("main ul.grid > li");
      await expect(cards.first()).toBeVisible();
      // One decorative box behind the grid: transparent until a card is pointed at or focused.
      const highlight = page.locator("main div.isolate > span.bg-orange-100[aria-hidden='true']");
      await expect(highlight).toHaveCount(1);
      await expect(highlight).toHaveCSS("opacity", "0");
      await cards.first().scrollIntoViewIfNeeded();
      const b = (await cards.first().boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await expect(highlight).toHaveCSS("opacity", "1");
      // It moves to the next card (a different position), and goes when the pointer leaves the grid.
      const where = async () => {
        const at = (await highlight.boundingBox())!;
        return `${Math.round(at.x)},${Math.round(at.y)}`;
      };
      const before = await where();
      await cards.nth(1).scrollIntoViewIfNeeded();
      const b2 = (await cards.nth(1).boundingBox())!;
      await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
      await expect.poll(where).not.toBe(before);
      await page.mouse.move(0, 0);
      await expect(highlight).toHaveCSS("opacity", "0");
      // The keyboard gets it too.
      await cards.first().getByRole("link").first().focus();
      await expect(highlight).toHaveCSS("opacity", "1");
    }
  });

  test(`TC-116: the hero spotlight is decoration, hidden from assistive technology (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}`);
    const spot = page.locator("svg.spotlight");
    await expect(spot).toHaveCount(1);
    await expect(spot).toHaveAttribute("aria-hidden", "true");
    expect(await spot.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  });
}

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  for (const locale of LOCALES) {
    test(`TC-116: nothing moves: the place name stays, no pause button, no tilt, no spotlight sweep (${locale})`, async ({
      page,
    }) => {
      const t = catalogs[locale];
      await page.goto(`/${locale}`);
      const h1 = page.getByRole("heading", { level: 1 });
      await expect(h1).toBeVisible();
      await expect(h1).toHaveText(t.home.title);
      await expect(page.getByRole("button", { name: t.home.flip.pause })).toHaveCount(0);
      await page.waitForTimeout(3800);
      await expect(h1).toHaveText(t.home.title);
      expect(await page.locator("svg.spotlight").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");

      const card = page.locator("section[aria-labelledby=owner-heading] .tilt").nth(1);
      await card.scrollIntoViewIfNeeded();
      const b = (await card.boundingBox())!;
      await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.1);
      await page.mouse.move(b.x + b.width * 0.92, b.y + b.height * 0.12);
      expect(await card.evaluate((el) => el.style.getPropertyValue("--tilt-y"))).toBe("");
    });
  }
});

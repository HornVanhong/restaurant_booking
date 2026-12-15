import { expect, test, type Page } from "@playwright/test";

import { en } from "../src/lib/i18n/messages/en";
import { km } from "../src/lib/i18n/messages/km";
import { Seed } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

// CHORE-037: the site on a narrow phone (360 px), in both languages. TC-116 checks axe and 320 px reflow; this checks the
// mobile layout choices themselves.
const catalogs = { en, km };
const LOCALES = ["en", "km"] as const;

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
test.beforeEach(async ({ page }) => requireApi(page));

const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

for (const locale of LOCALES) {
  const t = catalogs[locale];

  test(`TC-116: on a phone the newest restaurants are one swipe row and the page does not scroll sideways (${locale})`, async ({
    page,
    request,
  }) => {
    const seed = new Seed(request);
    for (let i = 0; i < 3; i++) await seed.bookable();
    await page.goto(`/${locale}`);
    const row = page.locator("section[aria-labelledby=newest-heading] ul.snap-row");
    await row.scrollIntoViewIfNeeded();
    const cards = row.locator(":scope > li");
    expect(await cards.count()).toBeGreaterThanOrEqual(3);
    // One row: the first two cards side by side, the second peeking in at the right edge.
    const [first, second] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
    expect(Math.abs(first.y - second.y)).toBeLessThan(2);
    expect(second.x).toBeLessThan(360);
    expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    // The cards are shown, not waiting on a scroll reveal that a sideways row would never finish.
    expect(await cards.nth(0).evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    await noSidewaysScroll(page);
  });

  test(`TC-116: on a phone the search filters sit two to a row (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/restaurants`);
    const form = page.getByRole("search", { name: t.search.formLabel });
    // A select's name includes its chosen option, so find the two by field name.
    const cuisine = form.locator("select[name=cuisine]");
    const province = form.locator("select[name=province]");
    const [a, b] = [(await cuisine.boundingBox())!, (await province.boundingBox())!];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    expect(a.x + a.width).toBeLessThanOrEqual(b.x);
    await noSidewaysScroll(page);
  });

  test(`TC-116: on a phone the account menu opens inside the screen (${locale})`, async ({ page, request }) => {
    const customer = await new Seed(request).user();
    await signIn(page, customer.email, `/${locale}/account`);
    await page.locator("header details summary").first().click();
    const panel = page.locator("header details[open] > div").first();
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await expect(panel.getByRole("link", { name: t.nav.myReservations })).toBeInViewport();
  });

  test(`TC-116: on a phone the footer links are at least 32 px tall (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/about`);
    const links = page.locator("footer ul a");
    expect(await links.count()).toBeGreaterThanOrEqual(3);
    for (const link of await links.all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(32);
  });
}

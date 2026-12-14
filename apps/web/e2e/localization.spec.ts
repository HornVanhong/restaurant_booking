import { expect, test, type Page } from "@playwright/test";

import { PASSWORD, phnomPenhDate, Seed, token, uniqueEmail } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

async function khmerFontLoaded(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const loaded = [...document.fonts].some((f) => /noto.?sans.?khmer/i.test(f.family) && f.status === "loaded");
    return loaded && /noto.?sans.?khmer/i.test(getComputedStyle(document.querySelector("h1")!).fontFamily);
  });
}

test("TC-115: the whole interface switches to Khmer and the choice is remembered", async ({
  page,
  request,
  browser,
  baseURL,
}) => {
  const word = token();
  const restaurant = await new Seed(request).bookable({
    name: `Bistro ${word}`,
    exception: { date: phnomPenhDate(10), note: `Holiday ${word}` },
    menu: { section: `Mains ${word}`, items: [{ name: `Amok ${word}`, price: "8.50" }] },
  });

  await page.goto(`/en/restaurants/${restaurant.slug}`);
  await page.getByRole("list", { name: "Language" }).getByRole("link", { name: "ខ្មែរ" }).click();

  await expect(page).toHaveURL(new RegExp(`/km/restaurants/${restaurant.slug}$`));
  await expect(page.locator("html")).toHaveAttribute("lang", "km");
  // A new document: nothing of the English page is left behind, hidden or not.
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("header")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "ស្វែងរកម៉ោង" })).toBeVisible();
  // Restaurant content stays as the restaurant entered it (D-012); the calendar follows the language.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(restaurant.name);
  await expect(page.getByRole("main")).toContainText(`Amok ${word}`);
  await expect(page.getByRole("main")).toContainText(
    new Intl.DateTimeFormat("km-KH-u-nu-latn", { month: "long", timeZone: "UTC" }).format(
      new Date(`${phnomPenhDate(10)}T00:00:00Z`),
    ),
  );
  expect(await khmerFontLoaded(page)).toBe(true);

  // Text drawn in the browser too: Chromium has no Khmer date data, so this must not fall back to English.
  await page.locator('section[id^="book-"] input[type="date"]').fill(phnomPenhDate(3));
  await page.getByRole("button", { name: "ស្វែងរកម៉ោង" }).click();
  const khmerDate = new Intl.DateTimeFormat("km-KH-u-nu-latn", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${phnomPenhDate(3)}T00:00:00Z`));
  await expect(page.locator('section[id^="book-"] legend')).toContainText(khmerDate);
  await expect(page.locator('section[id^="book-"]')).not.toContainText(/January|February|March|April|June|July|August|September|October|November|December/);

  await page.getByRole("navigation").getByRole("link", { name: "ភោជនីយដ្ឋាន", exact: true }).click();
  await expect(page).toHaveURL(/\/km\/restaurants$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/km$/);

  const khmerBrowser = await browser.newContext({ baseURL, locale: "km-KH" });
  const first = await khmerBrowser.newPage();
  await first.goto("/");
  await expect(first).toHaveURL(/\/km$/);
  await expect(first.locator("html")).toHaveAttribute("lang", "km");
  await khmerBrowser.close();
});

test("TC-115: without a language cookie, signing in follows the account's preferred language", async ({
  page,
  request,
}) => {
  const customer = await new Seed(request).user();
  const saved = await request.patch("/api/v1/me", {
    headers: { Authorization: `Bearer ${customer.token}` },
    data: { preferredLocale: "km" },
  });
  expect(saved.ok()).toBe(true);

  await signIn(page, customer.email);

  await expect(page).toHaveURL(/\/km\/account$/);
});

test("TC-115: registering from a direct Khmer link stays in Khmer and saves the preference", async ({ page }) => {
  // No language cookie yet: the sign-in and register pages do not set one.
  await page.goto("/km/register");
  await page.getByLabel("ឈ្មោះពេញ").fill("Dara Sok");
  await page.getByLabel("អ៊ីមែល").fill(uniqueEmail("customer"));
  await page.getByLabel("ពាក្យសម្ងាត់").fill(PASSWORD);
  await page.getByRole("button", { name: "បង្កើតគណនី" }).click();

  await expect(page).toHaveURL(/\/km\/account$/);
  await page.goto("/km/account/profile");
  await expect(page.getByRole("combobox", { name: "ភាសា" })).toHaveValue("km");
});

test("TC-181: before a page is interactive the language links keep the same page", async ({
  page,
  request,
  browser,
  baseURL,
}) => {
  const restaurant = await new Seed(request).bookable();
  // Without JavaScript the page stays as the server sent it, which is what a visitor sees before it is interactive.
  const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const served = await plain.newPage();

  for (const path of [`/restaurants/${restaurant.slug}`, "/account/reservations"]) {
    await served.goto(`/en${path}`);
    await served.getByRole("list", { name: "Language" }).getByRole("link", { name: "ខ្មែរ" }).click();
    await expect(served).toHaveURL(new RegExp(`/km${path}$`));
    await expect(served.locator("html")).toHaveAttribute("lang", "km");
    expect((await plain.cookies()).find((c) => c.name === "rb_locale")?.value).toBe("km");
  }
  await plain.close();

  // Once interactive, the link carries the full path and query.
  await page.goto("/en/restaurants?q=amok&sort=name");
  await expect(page.getByRole("list", { name: "Language" }).getByRole("link", { name: "ខ្មែរ" })).toHaveAttribute(
    "href",
    "/km/restaurants?q=amok&sort=name",
  );
});

test("TC-115: the language links stay put while the session is being checked", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/auth/refresh", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/en");
  const khmer = page.getByRole("list", { name: "Language" }).getByRole("link", { name: "ខ្មែរ" });
  await page.evaluate(() => document.fonts.ready);
  const before = await khmer.boundingBox();

  release();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

  expect(await khmer.boundingBox()).toEqual(before);
});

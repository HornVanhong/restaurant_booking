import { expect, test } from "@playwright/test";

import { phnomPenhDate, Seed, token } from "./support/seed";
import { followHeaderLink, requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-109: the restaurant page shows profile, images, hours and menu", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const full = await seed.bookable({
    name: `Bistro ${word}`,
    website: "https://example.com",
    image: `Dining room ${word}`,
    hours: [
      { day: 1, opens: "11:00", closes: "14:00" },
      { day: 5, opens: "17:00", closes: "01:00" },
    ],
    exception: { date: phnomPenhDate(10), note: `Holiday ${word}` },
    menu: { section: "Mains", items: [{ name: "Fish amok", price: "8.50" }] },
  });

  await page.goto(`/en/restaurants/${full.slug}`);

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(full.name);
  await expect(page).toHaveTitle(`${full.name} · Restaurant Booking Platform`);
  await expect(main.getByRole("img", { name: `Dining room ${word}` })).toBeVisible();
  await expect(main.getByRole("link", { name: "+85512345678" })).toHaveAttribute("href", "tel:+85512345678");
  await expect(main.getByRole("link", { name: "Visit website" })).toHaveAttribute("rel", "noopener noreferrer");
  await expect(main.getByRole("row", { name: /Monday/ })).toContainText("11:00 – 14:00");
  await expect(main.getByRole("row", { name: /Friday/ })).toContainText("17:00 – 01:00 (next day)");
  await expect(main.getByRole("row", { name: /Tuesday/ })).toContainText("Closed");
  await expect(main.getByText(`Holiday ${word}`)).toBeVisible();
  await expect(main.getByRole("listitem").filter({ hasText: "Fish amok" })).toContainText("$8.50");
});

test("TC-109: missing data is named, and an unknown restaurant is a localized not-found", async ({ page, request }) => {
  const sparse = await new Seed(request).bookable({ tables: [] });

  await page.goto(`/en/restaurants/${sparse.slug}`);
  await expect(page.getByText("Not provided")).toBeVisible();
  await expect(page.getByText("No menu published.")).toBeVisible();

  await page.goto(`/en/restaurants/no-such-${token()}`);
  await expect(page.getByRole("heading", { name: "We couldn't find this page." })).toBeVisible();

  await page.goto("/km/no/such/page");
  await expect(page.locator("html")).toHaveAttribute("lang", "km");
  await expect(page.getByRole("link", { name: "ទៅទំព័រដើម" })).toBeVisible();
});

test("TC-109: ids stay unique while earlier restaurant pages are kept for back navigation", async ({
  page,
  request,
}) => {
  const seed = new Seed(request);
  const word = token();
  const first = await seed.bookable({ name: `${word} First` });
  const second = await seed.bookable({ name: `${word} Second` });
  const list = page.getByRole("main");

  await page.goto(`/en/restaurants?q=${word}`);
  await list.getByRole("link", { name: first.name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(first.name);
  await followHeaderLink(page, "Restaurants");
  await page.getByRole("searchbox", { name: "Name or keyword" }).fill(word);
  await page.getByRole("button", { name: "Search" }).click();
  await list.getByRole("link", { name: second.name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(second.name);

  const duplicates = await page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
    return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  });
  expect(duplicates).toEqual([]);
  await page.getByRole("link", { name: "Book a table" }).click();
  await expect(page.getByRole("region", { name: "Book a table" })).toBeFocused();
});

const DIRECTIONS = "https://www.google.com/maps/dir/?api=1&destination=11.5564%2C104.9282";

test("TC-217: a restaurant with coordinates links to Google Maps directions, in en and km", async ({
  page,
  request,
}) => {
  const located = await new Seed(request).bookable({ coordinates: { latitude: 11.5564, longitude: 104.9282 } });

  for (const [locale, name] of [
    ["en", "Directions in Google Maps (opens in a new tab)"],
    ["km", "ផ្លូវទៅកាន់ហាងក្នុង Google Maps (បើកក្នុងផ្ទាំងថ្មី)"],
  ]) {
    await page.goto(`/${locale}/restaurants/${located.slug}`);
    const link = page.getByRole("main").getByRole("link", { name });
    await expect(link).toHaveAttribute("href", DIRECTIONS);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});

test("TC-218: a restaurant without coordinates has no Google Maps link", async ({ page, request }) => {
  const plain = await new Seed(request).bookable();

  await page.goto(`/en/restaurants/${plain.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(plain.name);
  await expect(page.getByText("12 Street 240")).toBeVisible();
  await expect(page.locator('a[href*="google."]')).toHaveCount(0);
});

test("TC-219: the directions link loads nothing from another origin and leaves the CSP unchanged", async ({
  page,
  request,
}) => {
  const seed = new Seed(request);
  const located = await seed.bookable({ coordinates: { latitude: 11.5564, longitude: 104.9282 } });
  const plain = await seed.bookable();
  const own = new URL(test.info().project.use.baseURL!).origin;
  const foreign: string[] = [];
  let seen = 0;
  page.on("request", (r) => {
    seen += 1;
    if (!r.url().startsWith("data:") && new URL(r.url()).origin !== own) foreign.push(r.url());
  });

  const response = await page.goto(`/en/restaurants/${located.slug}`);
  await expect(page.getByRole("link", { name: /Directions in Google Maps/ })).toBeVisible();
  await page.waitForLoadState("load");
  expect(seen, "the listener saw the page's own requests").toBeGreaterThan(1);
  expect(foreign).toEqual([]);

  // Same policy as a page without the link (nonces differ per response).
  const policy = (headers: Record<string, string>) =>
    headers["content-security-policy"].replace(/'nonce-[^']+'/g, "'nonce'");
  const withLink = policy(response!.headers());
  const without = policy((await request.get(`/en/restaurants/${plain.slug}`)).headers());
  expect(withLink).toBe(without);
  expect(withLink).not.toMatch(/google/i);
});

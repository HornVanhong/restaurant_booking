import { expect, test } from "@playwright/test";

import { Seed, token, type Restaurant } from "./support/seed";
import { requireApi } from "./support/ui";

test.describe.configure({ mode: "serial" });

const word = token();
let cuisineSlug: string;
let cuisineName: string;
let small: Restaurant;
let medium: Restaurant;
let large: Restaurant;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL });
  const seed = new Seed(request);
  const first = await seed.cuisine(`Alpha ${word}`);
  const second = await seed.cuisine(`Beta ${word}`);
  cuisineSlug = second.slug;
  cuisineName = second.nameEn;
  small = await seed.restaurant({ name: `${word} One`, cuisineId: first.id, priceLevel: 1, tables: [2] });
  medium = await seed.restaurant({ name: `${word} Two`, cuisineId: second.id, priceLevel: 3, province: "KH-17", tables: [4] });
  large = await seed.restaurant({ name: `${word} Three`, cuisineId: first.id, priceLevel: 4, province: "KH-2", tables: [8] });
  await seed.restaurant({ name: `${word} Pending`, cuisineId: first.id, approve: false });
  await request.dispose();
});

test.beforeEach(async ({ page }) => requireApi(page));

const results = (page: import("@playwright/test").Page) => page.getByRole("main").getByRole("heading", { level: 3 });

test("the home page shows twelve cuisines and keeps the rest one click away", async ({ page, request }) => {
  const seed = new Seed(request);
  for (let i = 0; i < 13; i++) await seed.cuisine(`Zed ${token()}`);
  await page.goto("/en");
  const nav = page.getByRole("navigation", { name: "Browse by cuisine" });
  await expect(nav.getByRole("link")).toHaveCount(12);
  await nav.getByText(/^Show \d+ more/).click();
  expect(await nav.getByRole("link").count()).toBeGreaterThan(12);
});

test("TC-108: search and filters list only matching approved restaurants", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("searchbox", { name: "Name or keyword" }).fill(word);
  await page.getByRole("button", { name: "Search" }).click();

  await expect(page).toHaveURL(new RegExp(`/en/restaurants\\?q=${word}`));
  await expect(page.getByRole("heading", { level: 2, name: "3 restaurants" })).toBeVisible();
  await expect(results(page)).toHaveText([small.name, large.name, medium.name]);

  const filter = async (label: string, value: string, expected: Restaurant[]) => {
    await page.goto(`/en/restaurants?q=${word}`);
    await page.getByRole("combobox", { name: label, exact: true }).selectOption(value);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(results(page)).toHaveText(expected.map((r) => r.name));
  };

  await filter("Cuisine", cuisineSlug, [medium]);
  await expect(page).toHaveURL(new RegExp(`cuisine=${cuisineSlug}`));
  await expect(page.getByRole("combobox", { name: "Cuisine", exact: true })).toHaveValue(cuisineSlug);
  await expect(page.getByRole("main")).toContainText(cuisineName);
  await filter("City or province", "KH-17", [medium]);
  await filter("Price level", "4", [large]);
  await filter("Party size", "6", [large]);
  await expect(page).toHaveURL(/partySize=6/);

  await page.goto(`/en/restaurants?q=${word}${token()}`);
  await expect(page.getByText("No restaurants match your search.")).toBeVisible();
  await page.getByRole("link", { name: "Clear all filters" }).click();
  await expect(page).toHaveURL(/\/en\/restaurants$/);
});

test("TC-108: results are paged with links", async ({ page, request }) => {
  const seed = new Seed(request);
  const tag = token();
  const cuisine = await seed.cuisine(`Paging ${tag}`);
  for (let i = 1; i <= 21; i++) {
    await seed.restaurant({ name: `${tag} ${String(i).padStart(2, "0")}`, cuisineId: cuisine.id });
  }

  await page.goto(`/en/restaurants?q=${tag}`);
  await expect(results(page)).toHaveCount(20);
  await page.getByRole("link", { name: "Next" }).click();

  await expect(page).toHaveURL(/page=1/);
  await expect(results(page)).toHaveText([`${tag} 21`]);
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
});

test("TC-108: the list works without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("/en/restaurants");
  await page.getByRole("searchbox", { name: "Name or keyword" }).fill(word);
  await page.getByRole("button", { name: "Search" }).click();

  await expect(results(page)).toHaveText([small.name, large.name, medium.name]);
  await results(page).first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(small.name);
  await expect(page.getByRole("heading", { name: "Opening hours" })).toBeVisible();
  // Playwright's text matching always skips <noscript>, so read the element itself and check that it is drawn.
  const message = page.locator('section[id^="book-"] noscript p');
  expect(await message.evaluate((el) => el.textContent)).toBe("Enable JavaScript to book a table.");
  expect(await message.boundingBox()).not.toBeNull();
  await expect(page.locator('section[id^="book-"]')).not.toContainText("Loading");
  await context.close();
});

test("TC-122: invalid filters are ignored with a notice", async ({ page }) => {
  await page.goto(`/en/restaurants?q=${word}&priceLevel=9&partySize=abc`);

  await expect(page.getByRole("status")).toContainText("Some filters were not valid and were ignored: Price level, Party size");
  await expect(results(page)).toHaveCount(3);
});

import { expect, test, type Page } from "@playwright/test";

import { named, openAsOwner } from "./support/owner";
import { Seed } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

async function addDish(page: Page, name: string, price: string) {
  await page.getByRole("button", { name: named("Add dish", "Starters") }).click();
  await page.getByLabel("Dish name").fill(name);
  await page.getByLabel("Price (USD)").fill(price);
  await page.getByRole("button", { name: "Add dish", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toBeVisible();
}

test("TC-139: menu changes reach the public menu", async ({ page, request }) => {
  const restaurant = await new Seed(request).bookable();

  await openAsOwner(page, restaurant, "/menu");
  await page.getByLabel("Section name").fill("Starters");
  await page.getByRole("button", { name: "Add section" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Starters" })).toBeVisible();
  for (const [name, price] of [
    ["Spring rolls", "3.5"],
    ["Papaya salad", "4"],
    ["Fish cakes", "4.25"],
    ["Morning glory", "2.75"],
  ]) {
    await addDish(page, name, price);
  }

  const dishes = page.getByRole("main").locator("li p.font-medium.break-words");
  await page.getByRole("button", { name: named("Move up", "Morning glory") }).click();
  await expect(dishes).toHaveText(["Spring rolls", "Papaya salad", "Morning glory", "Fish cakes"]);
  await page.getByRole("button", { name: named("Hide", "Papaya salad") }).click();
  await expect(page.getByRole("button", { name: named("Show", "Papaya salad") })).toBeVisible();
  await page.getByRole("button", { name: named("Delete", "Spring rolls") }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(dishes).toHaveText(["Papaya salad", "Morning glory", "Fish cakes"]);

  await page.goto(`/en/restaurants/${restaurant.slug}`);
  const items = page.getByRole("main").getByRole("listitem");
  await expect(items.filter({ hasText: "Morning glory" })).toContainText("$2.75");
  await expect(items.filter({ hasText: /Morning glory|Fish cakes/ })).toContainText(["Morning glory", "Fish cakes"]);
  await expect(page.getByText("Papaya salad")).toHaveCount(0);
  await expect(page.getByText("Spring rolls")).toHaveCount(0);
});

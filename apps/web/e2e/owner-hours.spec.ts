import { expect, test } from "@playwright/test";

import { named, offeredTimes, openAsOwner } from "./support/owner";
import { phnomPenhDate, Seed } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-137: new weekly hours and a closed date reach the public page", async ({ page, request }) => {
  const restaurant = await new Seed(request).bookable();
  const closed = phnomPenhDate(9);

  await openAsOwner(page, restaurant, "/hours");
  await page.getByLabel(named("Opens", "Monday 1")).fill("12:00");
  await page.getByLabel(named("Closes", "Monday 1")).fill("15:00");
  await page.getByRole("button", { name: "Save weekly hours" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await page.getByLabel("Date", { exact: true }).fill(closed);
  await page.getByLabel("Note (optional)").fill("Staff party");
  await page.getByRole("button", { name: "Save date" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Staff party" })).toContainText("Closed");

  expect(await offeredTimes(request, restaurant.slug, closed)).toEqual([]);
  await page.goto(`/en/restaurants/${restaurant.slug}`);
  await expect(page.getByRole("row", { name: /Monday/ })).toContainText("12:00 – 15:00");
  await expect(page.getByText("Staff party")).toBeVisible();
  await page.getByLabel("Date", { exact: true }).fill(closed);
  await page.getByRole("button", { name: "Find times" }).click();
  await expect(page.getByText(/No tables are available/)).toBeVisible();
});

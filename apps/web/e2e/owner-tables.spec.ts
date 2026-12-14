import { expect, test } from "@playwright/test";

import { named, offeredTimes, openAsOwner, ownerPath } from "./support/owner";
import { phnomPenhDate, Seed } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-140: tables make a restaurant bookable and booking rules shape the times", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable({ tables: [] });
  expect(await offeredTimes(request, restaurant.slug)).toEqual([]);

  await openAsOwner(page, restaurant, "/tables");
  const add = page.locator("form").filter({ has: page.getByRole("button", { name: "Add table" }) });
  for (const label of ["A1", "A2"]) {
    await add.getByLabel("Table name or number").fill(label);
    await add.getByLabel("Seats").fill("4");
    await add.getByRole("button", { name: "Add table" }).click();
    await expect(page.getByRole("heading", { name: `Table ${label}` })).toBeVisible();
  }
  expect(await offeredTimes(request, restaurant.slug)).toContain("12:30");

  // The booking takes one of the two tables; that one can no longer be deleted.
  await seed.reservation(await seed.user(), restaurant, phnomPenhDate(3), "12:00");
  const used = page.getByRole("listitem").filter({ hasText: "Table A1" });
  await used.getByRole("button", { name: named("Delete", "Table A1") }).click();
  await used.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(used.getByRole("alert")).toContainText("Deactivate it instead");
  await used.getByRole("button", { name: named("Deactivate", "Table A1") }).click();
  await used.getByRole("dialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(used.getByText("Inactive")).toBeVisible();

  const unused = page.getByRole("listitem").filter({ hasText: "Table A2" });
  await unused.getByRole("button", { name: named("Delete", "Table A2") }).click();
  await unused.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("heading", { name: "Table A2" })).toHaveCount(0);

  await add.getByLabel("Table name or number").fill("B1");
  await add.getByLabel("Seats").fill("4");
  await add.getByRole("button", { name: "Add table" }).click();
  await expect(page.getByRole("heading", { name: "Table B1" })).toBeVisible();

  await page.goto(ownerPath(restaurant, "/booking"));
  await page.getByRole("combobox", { name: "Time between start times (minutes)" }).selectOption("60");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  const times = await offeredTimes(request, restaurant.slug);
  expect(times).toContain("13:00");
  expect(times).not.toContain("12:30");
});

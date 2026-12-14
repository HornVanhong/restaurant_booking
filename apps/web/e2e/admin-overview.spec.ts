import { expect, test, type Page } from "@playwright/test";

import type { Statistics } from "../src/lib/api/admin";
import { adminGet, openAsAdmin } from "./support/admin";
import { phnomPenhDate, Seed } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

const total = async (page: Page, group: string) =>
  Number(await page.getByRole("region", { name: group }).locator("p").first().textContent());

test("TC-174: the overview counts the seeded rows and matches the API", async ({ page, request }) => {
  const seed = new Seed(request);
  const before = await adminGet<Statistics>(request, "/statistics");
  const restaurant = await seed.bookable();
  const date = phnomPenhDate(2);
  await seed.reservation(await seed.user(), restaurant, date, "12:00");

  await openAsAdmin(page, request);
  // Other tests add rows at the same time, so the page is compared with "at least" and with a fresh API answer.
  for (const [group, key] of [
    ["Accounts", "users"],
    ["Restaurants", "restaurants"],
    ["Reservations", "reservations"],
  ] as const) {
    await expect(page.getByRole("region", { name: group })).toBeVisible();
    const shown = await total(page, group);
    const now = await adminGet<Statistics>(request, "/statistics");
    expect(shown).toBeGreaterThan(before[key].total);
    expect(shown).toBeLessThanOrEqual(now[key].total);
    const rows = await page.getByRole("region", { name: group }).locator("tbody td").allTextContents();
    expect(rows.map(Number).reduce((a, b) => a + b, 0)).toBe(shown);
  }

  await page.getByLabel("From", { exact: true }).fill(date);
  await page.getByLabel("To", { exact: true }).fill(date);
  await page.getByRole("button", { name: "Show range" }).click();
  await expect(page.getByRole("status")).toContainText("reservations taking place, from");
  // Nothing was created on a future date; reservations taking place then are counted.
  await expect(page.getByRole("region", { name: "Accounts" }).locator("p").first()).toHaveText("0");
  const ranged = await adminGet<Statistics>(request, `/statistics?from=${date}&to=${date}`);
  expect(await total(page, "Reservations")).toBeGreaterThanOrEqual(1);
  expect(await total(page, "Reservations")).toBeLessThanOrEqual(ranged.reservations.total);
});

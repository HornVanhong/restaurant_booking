import { expect, test } from "@playwright/test";

import { km } from "../src/lib/i18n/messages/km";
import { openAsAdmin } from "./support/admin";
import { phnomPenhDate, Seed } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-178: every admin page and the reset page are Khmer under /km and keep entered content", async ({
  page,
  request,
}) => {
  test.slow();
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const guest = await seed.user();
  await seed.reservation(guest, restaurant, phnomPenhDate(2), "12:00");
  const main = page.getByRole("main");
  const pages: [string, string, string | null][] = [
    ["", km.admin.nav.overview, null],
    ["/restaurants", km.admin.nav.restaurants, null],
    [`/restaurants/${restaurant.id}`, restaurant.name, restaurant.name],
    ["/users", km.admin.nav.users, null],
    ["/users/new", km.admin.users.newTitle, null],
    [`/users/${guest.id}`, guest.displayName, guest.email],
    ["/reservations", km.admin.nav.reservations, null],
    [`/audit?restaurantId=${restaurant.id}`, km.admin.nav.audit, restaurant.name],
    ["/cuisines", km.admin.nav.cuisines, null],
  ];

  await openAsAdmin(page, request, "", "km");
  for (const [path, heading, content] of pages) {
    await page.goto(`/km/admin${path}`);
    await expect(page.locator("html")).toHaveAttribute("lang", "km");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(main.getByRole("navigation", { name: km.admin.sections })).toBeVisible();
    await expect(page.locator('main [aria-busy="true"]:visible')).toHaveCount(0);
    if (content) await expect(main.getByText(content).first()).toBeVisible();
  }

  // Catalogue names follow the language too.
  await page.goto(`/km/admin/restaurants/${restaurant.id}`);
  await expect(main.getByText(km.province["KH-12"])).toBeVisible();
  await expect(main.getByText(/ម្ហូប Cuisine/)).toBeVisible();

  await page.goto(`/km/admin/users/${guest.id}`);
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/admin/users/${guest.id}$`));
  await expect(page.getByRole("button", { name: "Suspend account" })).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/km/reset-password");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(km.reset.title);
  await expect(main.getByRole("alert")).toHaveText(km.reset.noCode);
});

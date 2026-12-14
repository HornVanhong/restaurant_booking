import { expect, test } from "@playwright/test";

import { ADMIN_PAGES } from "./support/admin";
import { phnomPenhDate, Seed } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-177: customers, owners and visitors reach no admin page and get no data", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const guest = await seed.user();
  const booking = await seed.reservation(guest, restaurant, phnomPenhDate(2), "12:00");
  const paths = [...ADMIN_PAGES, `/restaurants/${restaurant.id}`, `/users/${guest.id}`];
  const adminCalls: string[] = [];
  page.on("request", (r) => r.url().includes("/api/v1/admin/") && adminCalls.push(r.url()));

  for (const account of [guest, restaurant.owner]) {
    await page.context().clearCookies();
    await signIn(page, account.email, "/en/account");
    for (const path of paths) {
      await page.goto(`/en/admin${path}`);
      await expect(page.getByRole("heading", { name: "You don’t have access to this page" })).toBeVisible();
      await expect(page.getByRole("main")).not.toContainText(booking.reference);
    }
    const response = await request.get("/api/v1/admin/users", {
      headers: { Authorization: `Bearer ${account.token}` },
    });
    expect(response.status()).toBe(403);
  }

  await page.context().clearCookies();
  await page.goto("/en/admin/users");
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Fadmin%2Fusers/);
  expect(adminCalls).toEqual([]);
});

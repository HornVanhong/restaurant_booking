import { expect, test } from "@playwright/test";

import { OWNER_SECTIONS, ownerPath } from "./support/owner";
import { phnomPenhDate, Seed } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-143: another owner finds nothing, and a customer has no access", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const guest = await seed.user();
  const booking = await seed.reservation(guest, restaurant, phnomPenhDate(0, new Date(Date.now() + 86_400_000)), "12:00");
  const other = await seed.user("RESTAURANT_OWNER");

  await signIn(page, other.email, "/en/owner");
  await expect(page.getByText("You have no restaurants yet.")).toBeVisible();
  for (const section of OWNER_SECTIONS) {
    await page.goto(ownerPath(restaurant, section));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn't find this restaurant.");
    await expect(page.getByRole("main")).not.toContainText(restaurant.name);
    await expect(page.getByRole("main")).not.toContainText(booking.reference);
  }

  await page.context().clearCookies();
  await signIn(page, guest.email, "/en/account");
  await page.goto("/en/owner");
  await expect(page.getByRole("heading", { name: "You don’t have access to this page" })).toBeVisible();
  await page.goto(ownerPath(restaurant, "/reservations"));
  await expect(page.getByRole("heading", { name: "You don’t have access to this page" })).toBeVisible();
});

import { expect, test } from "@playwright/test";

import { openAsAdmin } from "./support/admin";
import { named } from "./support/owner";
import { phnomPenhDate, Seed, token } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-173: find a booking by date and by reference and cancel it", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const guest = await seed.user();
  const date = phnomPenhDate(2);
  const booking = await seed.reservation(guest, restaurant, date, "12:00");
  const reason = `Flooding ${token()}`;
  const row = page.getByRole("listitem").filter({ hasText: booking.reference });

  await openAsAdmin(page, request, `/restaurants/${restaurant.id}`);
  await page.getByRole("link", { name: "Reservations of this restaurant" }).click();
  await page.getByLabel("To", { exact: true }).fill(date);
  await page.getByLabel("From", { exact: true }).fill(date);
  await expect(row).toContainText("12:00");
  await expect(row).toContainText(restaurant.name);
  await expect(row).toContainText(guest.displayName);

  await page.goto("/en/admin/reservations");
  await page.getByLabel("Booking reference").fill(booking.reference);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("status").filter({ hasText: /reservation/ })).toHaveText("1 reservation");

  await row.getByRole("button", { name: named("Cancel reservation", `${restaurant.name} 12:00 ${guest.displayName}`) }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill(reason);
  await dialog.getByRole("button", { name: "Cancel reservation" }).click();
  await expect(page.getByRole("status").filter({ hasText: "The reservation is cancelled." })).toBeVisible();
  await expect(row).toContainText("Cancelled by the platform");

  await page.context().clearCookies();
  await signIn(page, guest.email, `/en/account/reservations/${booking.id}`);
  await expect(page.getByText("The platform", { exact: true })).toBeVisible();
  await expect(page.getByText(reason)).toBeVisible();
});

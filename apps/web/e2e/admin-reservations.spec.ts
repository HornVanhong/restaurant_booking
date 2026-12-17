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

test("TC-173: status chips, one restaurant and Clear filters narrow and widen the list", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const guest = await seed.user();
  // A day of its own (two weeks out, one of ten), so the shared database never pushes these rows onto a second page.
  const date = phnomPenhDate(14 + Math.floor(Math.random() * 10));
  const kept = await seed.reservation(guest, restaurant, date, "12:00");
  const dropped = await seed.reservation(guest, restaurant, date, "14:00");
  await seed.cancel(guest, dropped.id);
  const rowOf = (reference: string) => page.getByRole("listitem").filter({ hasText: reference });
  const chip = (name: string) => page.getByRole("button", { name, exact: true });
  const clear = page.getByRole("button", { name: "Clear filters" });

  await openAsAdmin(page, request, "/reservations");
  await expect(clear).toBeDisabled();
  await page.getByLabel("To", { exact: true }).fill(date);
  await page.getByLabel("From", { exact: true }).fill(date);
  await expect(rowOf(kept.reference)).toBeVisible();
  await expect(rowOf(dropped.reference)).toBeVisible();
  await expect(rowOf(kept.reference)).toContainText("(GMT+7)");

  // Each chip is the backend's own status; the cancelled booking says who cancelled it.
  await chip("Cancelled").click();
  await expect(chip("Cancelled")).toHaveAttribute("aria-pressed", "true");
  await expect(rowOf(dropped.reference)).toContainText("Cancelled by the customer");
  await expect(rowOf(kept.reference)).toHaveCount(0);
  await chip("Confirmed").click();
  await expect(rowOf(kept.reference)).toBeVisible();
  await expect(rowOf(dropped.reference)).toHaveCount(0);
  await chip("All").click();
  await expect(rowOf(dropped.reference)).toBeVisible();

  // One restaurant from a row; Clear filters keeps it and puts the dates back to today.
  await rowOf(kept.reference)
    .getByRole("button", { name: named("Only this restaurant", `${restaurant.name} 12:00 ${guest.displayName}`) })
    .click();
  await expect(page.getByText(`Restaurant: ${restaurant.name}`)).toBeVisible();
  await chip("Confirmed").click();
  await clear.click();
  await expect(page.getByLabel("From", { exact: true })).toHaveValue(phnomPenhDate(0));
  await expect(page.getByLabel("To", { exact: true })).toHaveValue(phnomPenhDate(0));
  await expect(chip("All")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(`Restaurant: ${restaurant.name}`)).toBeVisible();
  await expect(page).toHaveURL(/\/en\/admin\/reservations/);

  // Nothing for today in this restaurant: the page says so, and a missed-booking filter offers a way out.
  await expect(page.getByRole("status").filter({ hasText: "No reservations match." })).toBeVisible();
  await expect(page.getByText("Nothing is booked for today.")).toBeVisible();
  await chip("Missed").click();
  await expect(page.getByText("Try another date range, status or reference.")).toBeVisible();
  await clear.last().click();
  await expect(chip("All")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Nothing is booked for today.")).toBeVisible();
  await page.getByRole("button", { name: "Show all restaurants" }).click();
  await expect(page.getByText(`Restaurant: ${restaurant.name}`)).toHaveCount(0);
});

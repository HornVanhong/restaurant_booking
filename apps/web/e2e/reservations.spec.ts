import { expect, test } from "@playwright/test";

import { phnomPenhDate, Seed } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-113: upcoming and past lists, detail and cancellation", async ({ page, request }) => {
  const seed = new Seed(request);
  const flexible = await seed.bookable();
  const strict = await seed.bookable({ cutoffMinutes: 10080 });
  const customer = await seed.user();
  const later = await seed.reservation(customer, flexible, phnomPenhDate(3), "18:00");
  const sooner = await seed.reservation(customer, strict, phnomPenhDate(2), "18:00");
  const cancelled = await seed.reservation(customer, flexible, phnomPenhDate(5), "18:00");
  await seed.cancel(customer, cancelled.id);
  const view = (reference: string) => page.getByRole("link", { name: `View reservation ${reference}` });

  await signIn(page, customer.email, "/en/account/reservations");

  await expect(page.getByRole("link", { name: /^View reservation/ })).toHaveText([
    `View reservation ${sooner.reference}`,
    `View reservation ${later.reference}`,
  ]);
  await expect(page.getByRole("main")).toContainText("18:00");
  await page.getByRole("link", { name: "Past" }).click();
  await expect(view(cancelled.reference)).toBeVisible();
  await expect(view(later.reference)).toHaveCount(0);

  // Inside the cancellation window: no button, only the explanation and the phone number.
  await page.getByRole("link", { name: "Upcoming" }).click();
  await view(sooner.reference).click();
  await expect(page.getByText("The cancellation deadline has passed.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Call +85512345678" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel reservation" })).toHaveCount(0);

  await page.getByRole("link", { name: "Back to my reservations" }).click();
  await view(later.reference).click();
  await page.getByRole("button", { name: "Cancel reservation" }).click();
  const dialog = page.getByRole("dialog", { name: "Cancel this reservation?" });
  await dialog.getByRole("textbox").fill("Plans changed");
  await dialog.getByRole("button", { name: "Cancel reservation" }).click();

  await expect(page.getByText("Reservation cancelled.")).toBeFocused();
  await expect(page.getByRole("main")).toContainText("Cancelled");
  await expect(page.getByRole("main")).toContainText("Plans changed");
  await page.getByRole("link", { name: "Back to my reservations" }).click();
  await page.getByRole("link", { name: "Past" }).click();
  await expect(view(later.reference)).toBeVisible();
});

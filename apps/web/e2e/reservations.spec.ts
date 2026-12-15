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
  await expect(page.getByRole("button", { name: "Cancel reservation", exact: true })).toHaveCount(0);

  await page.getByRole("link", { name: "Back to my reservations" }).click();
  await view(later.reference).click();
  await page.getByRole("button", { name: "Cancel reservation", exact: true }).click();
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

test("TC-113: the reservations dashboard counts, searches, cancels from the list and welcomes a new guest", async ({
  page,
  request,
}) => {
  const seed = new Seed(request);
  const flexible = await seed.bookable();
  const customer = await seed.user();
  const first = await seed.reservation(customer, flexible, phnomPenhDate(3), "18:00");
  const second = await seed.reservation(customer, flexible, phnomPenhDate(4), "19:00");
  const gone = await seed.reservation(customer, flexible, phnomPenhDate(5), "18:00");
  await seed.cancel(customer, gone.id);

  await signIn(page, customer.email, "/en/account/reservations");
  await expect(page.getByRole("heading", { level: 1, name: "Your Dining Journey" })).toBeVisible();

  // The counts come from the customer's own reservations: two coming up, one cancelled, none completed.
  const summary = page.getByRole("region", { name: "Reservation summary" });
  await expect(summary.getByRole("listitem").filter({ hasText: "Upcoming" })).toContainText("2");
  await expect(summary.getByRole("listitem").filter({ hasText: "Completed" })).toContainText("0");
  await expect(summary.getByRole("listitem").filter({ hasText: "Cancelled" })).toContainText("1");

  // Search narrows the cards on the page by restaurant or reference.
  await expect(page.getByRole("link", { name: /^View reservation/ })).toHaveCount(2);
  await page.getByRole("searchbox", { name: "Search reservations" }).fill(second.reference.toLowerCase());
  await expect(page.getByRole("link", { name: /^View reservation/ })).toHaveText([`View reservation ${second.reference}`]);
  await page.getByRole("searchbox", { name: "Search reservations" }).fill("no such booking");
  await expect(page.getByText("No reservations match your search.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search reservations" }).fill("");

  // Cancel from the list, through the same dialog as the detail page.
  await page.getByRole("button", { name: `Cancel reservation ${first.reference}` }).click();
  const dialog = page.getByRole("dialog", { name: "Cancel this reservation?" });
  await dialog.getByRole("button", { name: "Cancel reservation" }).click();
  await expect(page.getByText("Reservation cancelled.")).toBeFocused();
  await expect(page.getByRole("link", { name: /^View reservation/ })).toHaveText([`View reservation ${second.reference}`]);
  await expect(summary.getByRole("listitem").filter({ hasText: "Upcoming" })).toContainText("1");
  await expect(summary.getByRole("listitem").filter({ hasText: "Cancelled" })).toContainText("2");

  // The Cancelled tab lists both cancelled bookings.
  await page.getByRole("link", { name: "Cancelled", exact: true }).click();
  await expect(page.getByRole("link", { name: `View reservation ${first.reference}` })).toBeVisible();
  await expect(page.getByRole("link", { name: `View reservation ${gone.reference}` })).toBeVisible();
  await expect(page.getByRole("link", { name: `View reservation ${second.reference}` })).toHaveCount(0);

  // Someone with no bookings gets a welcome, not an empty list.
  const newcomer = await seed.user();
  await page.context().clearCookies();
  await signIn(page, newcomer.email, "/en/account/reservations");
  await expect(page.getByRole("heading", { name: "Your next great meal is waiting." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore Restaurants" })).toBeVisible();
});

test("TC-113: the account overview shows the profile, the account menu, real counts and the next bookings", async ({
  page,
  request,
}) => {
  const seed = new Seed(request);
  const flexible = await seed.bookable();
  const customer = await seed.user();
  const first = await seed.reservation(customer, flexible, phnomPenhDate(3), "18:00");
  const second = await seed.reservation(customer, flexible, phnomPenhDate(4), "19:00");
  const gone = await seed.reservation(customer, flexible, phnomPenhDate(5), "18:00");
  await seed.cancel(customer, gone.id);

  await signIn(page, customer.email, "/en/account");
  await expect(page.getByRole("heading", { level: 1, name: "My Account" })).toBeVisible();
  await expect(page.getByTestId("account-email")).toHaveText(customer.email);

  // The menu lists only pages that exist, and marks this one.
  const menu = page.getByRole("navigation", { name: "Account" });
  await expect(menu.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  await expect(menu.getByRole("link", { name: "My reservations" })).toHaveAttribute("href", "/en/account/reservations");
  await expect(menu.getByRole("link", { name: "Profile settings" })).toHaveAttribute("href", "/en/account/profile");

  const summary = page.getByRole("region", { name: "Reservation summary" });
  await expect(summary.getByRole("listitem").filter({ hasText: "Upcoming" })).toContainText("2");
  await expect(summary.getByRole("listitem").filter({ hasText: "Cancelled" })).toContainText("1");

  // Upcoming first, soonest first; the other two tabs show the rest.
  await expect(page.getByRole("link", { name: /^View reservation/ })).toHaveText([
    `View reservation ${first.reference}`,
    `View reservation ${second.reference}`,
  ]);
  // HeroUI Tabs: real tab semantics and arrow-key navigation.
  const tabs = page.getByRole("tablist", { name: "Reservation lists" });
  await expect(tabs.getByRole("tab", { name: "Upcoming" })).toHaveAttribute("aria-selected", "true");
  await tabs.getByRole("tab", { name: "Past" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Cancelled" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: `View reservation ${gone.reference}` })).toBeVisible();
  await expect(page.getByRole("link", { name: /^View reservation/ })).toHaveCount(1);
  await tabs.getByRole("tab", { name: "Upcoming" }).click();
  await expect(tabs.getByRole("tab", { name: "Upcoming" })).toHaveAttribute("aria-selected", "true");

  // Cancelling here works as on the reservations page, and the counts follow.
  await page.getByRole("button", { name: `Cancel reservation ${first.reference}` }).click();
  await page
    .getByRole("dialog", { name: "Cancel this reservation?" })
    .getByRole("button", { name: "Cancel reservation" })
    .click();
  await expect(page.getByText("Reservation cancelled.")).toBeFocused();
  await expect(page.getByRole("link", { name: /^View reservation/ })).toHaveText([`View reservation ${second.reference}`]);
  await expect(summary.getByRole("listitem").filter({ hasText: "Upcoming" })).toContainText("1");
  await expect(summary.getByRole("listitem").filter({ hasText: "Cancelled" })).toContainText("2");

  // Menu link, then edit profile still work.
  await menu.getByRole("link", { name: "Profile settings" }).click();
  await expect(page).toHaveURL(/\/en\/account\/profile$/);
});

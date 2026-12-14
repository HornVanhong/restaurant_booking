import { expect, test } from "@playwright/test";

import { named, openAsOwner, ownerPath } from "./support/owner";
import { PASSWORD, phnomPenhDate, Seed, token } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-141: the owner lists a day, filters it and cancels with a reason the customer sees", async ({
  page,
  request,
  browser,
  baseURL,
}) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable({ tables: [4, 4] });
  const [first, second] = [await seed.user(), await seed.user()];
  const date = phnomPenhDate(3);
  await seed.reservation(first, restaurant, date, "12:00");
  const cancelled = await seed.reservation(second, restaurant, date, "18:00", 3);
  const reason = `Kitchen closed ${token()}`;

  await openAsOwner(page, restaurant, "/reservations");
  await expect(page.getByText("No reservations for these dates.")).toBeVisible();
  await page.getByLabel("To", { exact: true }).fill(date);
  await page.getByLabel("From", { exact: true }).fill(date);
  await expect(page.getByText("2 reservations")).toBeVisible();
  const rows = page.getByRole("main").getByRole("listitem").filter({ hasText: "Reference" });
  await expect(rows).toContainText(["12:00", "18:00"]);

  const row = rows.filter({ hasText: cancelled.reference });
  await expect(row).toContainText("No phone");
  await row.getByRole("button", { name: named("Cancel booking", `18:00 ${second.displayName}`) }).click();
  await row.getByRole("dialog").getByLabel("Reason").fill(reason);
  await row.getByRole("dialog").getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByRole("status")).toHaveText("Reservation cancelled.");
  await expect(row).toContainText(reason);

  await page.getByRole("combobox", { name: "Status" }).selectOption("CANCELLED");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(cancelled.reference);
  await page.getByRole("combobox", { name: "Status" }).selectOption("CONFIRMED");
  await expect(rows).toHaveCount(1);
  await expect(rows).not.toContainText(cancelled.reference);

  const context = await browser.newContext({ baseURL });
  const customer = await context.newPage();
  await signIn(customer, second.email, `/en/account/reservations/${cancelled.id}`, PASSWORD);
  await expect(customer.locator("dt:text-is('Status') + dd")).toContainText("Cancelled");
  await expect(customer.getByText(reason)).toBeVisible();
  await context.close();
});

test("TC-142: figures and the overview match the bookings made", async ({ page, request }) => {
  const seed = new Seed(request);
  // Open from noon to 11:00 the next morning, so a slot later today exists at almost any hour of the run.
  const restaurant = await seed.bookable({
    hours: [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, opens: "12:00", closes: "11:00" })),
    tables: [4, 4, 4],
  });
  const later = phnomPenhDate(3);
  for (const time of ["13:00", "18:00"]) {
    await seed.reservation(await seed.user(), restaurant, later, time);
  }
  const customer = await seed.user();
  const dropped = await seed.reservation(customer, restaurant, later, "20:00", 3);
  await seed.cancel(customer, dropped.id);

  const today = phnomPenhDate(0);
  const slots = await request.get(`/api/v1/restaurants/${restaurant.slug}/availability?date=${today}&partySize=2`);
  const { slots: open } = (await slots.json()) as { slots: { startsAt: string }[] };
  const startToday = open.map((s) => new Date(s.startsAt)).find((s) => phnomPenhDate(0, s) === today);
  if (startToday) {
    const time = new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: "Asia/Phnom_Penh" }).format(startToday);
    await seed.reservation(await seed.user(), restaurant, today, time);
  }

  await openAsOwner(page, restaurant);
  const main = page.getByRole("main");
  await expect(main.getByText(startToday ? "1 reservation" : "0 reservations", { exact: true })).toBeVisible();
  await expect(main.getByText(startToday ? "2 guests" : "0 guests", { exact: true })).toBeVisible();

  await page.goto(ownerPath(restaurant, "/analytics"));
  await page.getByLabel("From", { exact: true }).fill(later);
  await page.getByLabel("To", { exact: true }).fill(later);
  await page.getByRole("button", { name: "Show figures" }).click();
  const tile = (label: string) => main.locator("dl > div").filter({ has: page.getByText(label, { exact: true }) });
  await expect(tile("Reservations").locator("dd").first()).toHaveText("3");
  await expect(tile("Guests").locator("dd").first()).toHaveText("4");
  await expect(tile("Confirmed").locator("dd").first()).toHaveText("2");
  await expect(tile("Cancelled").locator("dd").first()).toHaveText("1");
  await expect(page.getByTestId("bar")).toHaveCount(1);
  await expect(page.getByRole("table", { name: "Figures per day" }).locator("tbody td")).toHaveText([
    "2",
    "0",
    "1",
    "0",
    "4",
  ]);

  await page.getByLabel("From", { exact: true }).fill(phnomPenhDate(20));
  await page.getByLabel("To", { exact: true }).fill(phnomPenhDate(90));
  await page.getByRole("button", { name: "Show figures" }).click();
  await expect(main.getByText("No reservations in this period.")).toBeVisible();
});

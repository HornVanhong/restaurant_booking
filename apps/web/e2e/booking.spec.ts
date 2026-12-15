import { expect, test, type Page } from "@playwright/test";

import { PASSWORD, phnomPenhDate, phnomPenhInstant, Seed, uniqueEmail } from "./support/seed";
import { chooseTime, requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

const reviewPath = (slug: string, date: string, time: string, party = 2) =>
  `/en/restaurants/${slug}/book?${new URLSearchParams({
    date,
    partySize: String(party),
    startsAt: phnomPenhInstant(date, time),
  })}`;

const confirm = (page: Page) => page.getByRole("button", { name: "Confirm reservation" }).click();

test("TC-110: a visitor chooses a time, creates an account and confirms", async ({ page, request }) => {
  const restaurant = await new Seed(request).bookable();
  const date = phnomPenhDate(2);

  await page.goto(`/en/restaurants/${restaurant.slug}`);
  await chooseTime(page, date, "18:00");
  await page.getByRole("link", { name: "Continue" }).click();

  await expect(page).toHaveURL(/\/en\/login\?next=/);
  await page.getByRole("link", { name: "Create an account" }).click();
  // The sign-in page stays mounted but hidden for back navigation, so match the visible fields only.
  await page.getByRole("textbox", { name: "Full name" }).fill("Dara Sok");
  await page.getByRole("textbox", { name: "Email" }).fill(uniqueEmail("customer"));
  await page.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Review your reservation" })).toBeFocused();
  const main = page.getByRole("main");
  await expect(main).toContainText(restaurant.name);
  await expect(main).toContainText("18:00 (GMT+7)");
  await expect(main).toContainText("2 people");
  await page.getByRole("textbox", { name: /Notes for the restaurant/ }).fill("Window seat, please");
  await confirm(page);

  await expect(page).toHaveURL(/\/en\/account\/reservations\/[0-9a-f-]+\?created=1$/);
  await expect(page.getByRole("heading", { name: "Reservation confirmed" })).toBeFocused();
  const reference = (await page.getByRole("status").locator("strong").textContent())!;
  expect(reference).toHaveLength(8);
  await expect(main).toContainText("18:00 (GMT+7)");

  await page.getByRole("link", { name: "Back to my reservations" }).click();
  await expect(page.getByRole("link", { name: `View reservation ${reference}` })).toBeVisible();
});

test("TC-111: the second customer learns that the time has gone", async ({ page, request, browser, baseURL }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable({ tables: [4] });
  const date = phnomPenhDate(3);
  const [first, second] = [await seed.user(), await seed.user()];
  const otherContext = await browser.newContext({ baseURL });
  const other = await otherContext.newPage();

  await signIn(page, first.email, reviewPath(restaurant.slug, date, "18:00"));
  await signIn(other, second.email, reviewPath(restaurant.slug, date, "18:00"));
  await expect(page.getByRole("button", { name: "Confirm reservation" })).toBeVisible();
  await expect(other.getByRole("button", { name: "Confirm reservation" })).toBeVisible();

  await confirm(page);
  await expect(page.getByRole("heading", { name: "Reservation confirmed" })).toBeVisible();
  await confirm(other);

  const alert = other.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("This time is no longer available.");
  await alert.getByRole("link", { name: "Choose another time" }).click();
  await expect(other).toHaveURL(new RegExp(`/en/restaurants/${restaurant.slug}\\?date=${date}&partySize=2`));
  await expect(other.getByLabel("Date", { exact: true })).toHaveValue(date);
  await other.getByRole("button", { name: "Find times" }).click();
  await expect(other.getByRole("radio", { name: "12:00" })).toBeVisible();
  await expect(other.getByRole("radio", { name: "18:00" })).toHaveCount(0);
  await otherContext.close();
});

test("TC-112: only customers can book, and only at bookable restaurants", async ({ page, request, browser, baseURL }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const closed = await seed.bookable({ tables: [] });
  const owner = await seed.user("RESTAURANT_OWNER");
  const admin = seed.adminCredentials();
  const accounts = [
    { email: owner.email, password: PASSWORD },
    { email: admin.email, password: admin.password },
  ];

  for (const account of accounts) {
    const context = await browser.newContext({ baseURL });
    const tab = await context.newPage();
    await signIn(tab, account.email, `/en/restaurants/${restaurant.slug}`, account.password);
    await chooseTime(tab, phnomPenhDate(2), "18:00");
    await expect(tab.getByText("Booking needs a customer account.")).toBeVisible();
    await expect(tab.getByRole("link", { name: "Continue" })).toHaveCount(0);
    await context.close();
  }

  await page.goto(`/en/restaurants/${closed.slug}`);
  await expect(page.getByText("Online booking is not available for this restaurant yet.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Find times" })).toHaveCount(0);
});

test.describe("TC-121: a visitor whose browser is in Los Angeles", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("the earliest date is the restaurant's today", async ({ page, request }) => {
    const restaurant = await new Seed(request).bookable();
    // Half past midnight tomorrow in Phnom Penh is still the morning of today in Los Angeles.
    const today = phnomPenhDate(1);
    await page.clock.setFixedTime(new Date(`${today}T00:30:00+07:00`));

    await page.goto(`/en/restaurants/${restaurant.slug}`);

    await expect(page.getByLabel("Date", { exact: true })).toHaveAttribute("min", today);
    await expect(page.getByLabel("Date", { exact: true })).toHaveValue(today);
  });

  test("times are the restaurant's wall times all the way to the confirmation", async ({ page, request }) => {
    const seed = new Seed(request);
    const restaurant = await seed.bookable();
    const customer = await seed.user();
    const date = phnomPenhDate(3);

    await signIn(page, customer.email, `/en/restaurants/${restaurant.slug}`);
    await chooseTime(page, date, "18:00");
    await expect(page.getByText("Times are in the restaurant's local time (GMT+7).").last()).toBeVisible();
    await page.getByRole("link", { name: "Continue" }).click();
    await expect(page.getByRole("main")).toContainText("18:00 (GMT+7)");
    await confirm(page);

    await expect(page.getByRole("heading", { name: "Reservation confirmed" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText("18:00 (GMT+7)");
  });
});

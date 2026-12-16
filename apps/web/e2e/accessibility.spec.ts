import { expect, test, type Locator } from "@playwright/test";

import { en } from "../src/lib/i18n/messages/en";
import { km } from "../src/lib/i18n/messages/km";
import { phnomPenhDate, phnomPenhInstant, Seed, token, type Account, type Restaurant } from "./support/seed";
import { expectAccessiblePage, requireApi, signIn } from "./support/ui";

const catalogs = { en, km };
const LOCALES = ["en", "km"] as const;

test.describe.configure({ mode: "serial" });

const word = token();
let restaurant: Restaurant;
let customer: Account;
let reservationId: string;

test.beforeAll(async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL });
  const seed = new Seed(request);
  restaurant = await seed.bookable({
    name: `Bistro ${word}`,
    website: "https://example.com",
    // TC-220: the scans below include the directions link (FR-033).
    coordinates: { latitude: 11.5564, longitude: 104.9282 },
    image: `Dining room ${word}`,
    exception: { date: phnomPenhDate(10), note: `Holiday ${word}` },
    menu: { section: "Mains", items: [{ name: "Fish amok", price: "8.50" }] },
  });
  customer = await seed.user();
  reservationId = (await seed.reservation(customer, restaurant, phnomPenhDate(4), "12:00")).id;
  await request.dispose();
});

test.beforeEach(async ({ page }) => requireApi(page));

const reviewPath = (locale: string) =>
  `/${locale}/restaurants/${restaurant.slug}/book?${new URLSearchParams({
    date: phnomPenhDate(2),
    partySize: "2",
    startsAt: phnomPenhInstant(phnomPenhDate(2), "18:00"),
  })}`;

for (const locale of LOCALES) {
  const messages = catalogs[locale];

  test(`TC-116: public pages have no detectable WCAG violations (${locale})`, async ({ page }) => {
    for (const path of ["", `/restaurants?q=${word}`, "/login", "/register", "/about"]) {
      await page.goto(`/${locale}${path}`);
      await expectAccessiblePage(page);
    }
    await page.goto(`/${locale}/restaurants/${restaurant.slug}`);
    await page.locator('section[id^="book-"] input[type="date"]').fill(phnomPenhDate(2));
    await page.getByRole("button", { name: messages.booking.findTimes }).click();
    await page.getByRole("radio", { name: "18:00" }).check();
    await expectAccessiblePage(page);
  });

  test(`TC-116: signed-in pages have no detectable WCAG violations (${locale})`, async ({ page }) => {
    await signIn(page, customer.email, "/en/account");
    const pages = [
      reviewPath(locale),
      `/${locale}/account`,
      `/${locale}/account/reservations`,
      `/${locale}/account/reservations/${reservationId}?created=1`,
      `/${locale}/account/profile`,
    ];
    for (const path of pages) {
      await page.goto(path);
      await expectAccessiblePage(page);
    }
    await page.goto(`/${locale}/account/reservations/${reservationId}`);
    await page.getByRole("button", { name: messages.reservations.cancel }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessiblePage(page);
  });

  test(`TC-118: form errors are announced and linked to their fields (${locale})`, async ({ page }) => {
    const describes = async (field: Locator, message: string) => {
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    };
    const alert = page.getByRole("main").getByRole("alert").first();

    await page.goto(`/${locale}/register`);
    await page.getByLabel(messages.auth.fullName, { exact: true }).fill("Dara");
    const email = page.getByLabel(messages.auth.email, { exact: true });
    await email.fill("not-an-email");
    await page.getByLabel(messages.auth.password, { exact: true }).fill("short");
    await page.getByRole("button", { name: messages.auth.create }).click();
    await expect(alert).toHaveText(messages.validation.form);
    await describes(email, messages.validation.emailInvalid);
    await describes(page.getByLabel(messages.auth.password, { exact: true }), messages.validation.passwordLength);
    await expect(email).toBeFocused();

    await signIn(page, customer.email, reviewPath(locale));
    const notes = page.locator("main textarea");
    await notes.fill("x".repeat(501));
    await page.getByRole("button", { name: messages.booking.confirm }).click();
    await expect(alert).toContainText(messages.validation.form);
    await describes(notes, messages.booking.notesTooLong);
    await expect(notes).toBeFocused();

    await page.goto(`/${locale}/account/profile`);
    const phone = page.getByLabel(messages.profile.phone, { exact: true });
    await phone.fill("abc");
    await page.getByRole("button", { name: messages.profile.save }).click();
    await expect(alert).toHaveText(messages.validation.form);
    await describes(phone, messages.validation.phone);
    await expect(phone).toBeFocused();
  });
}

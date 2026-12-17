import { expect, test, type Locator, type Page } from "@playwright/test";

import { en } from "../src/lib/i18n/messages/en";
import { km } from "../src/lib/i18n/messages/km";
import { ADMIN_PAGES, openAsAdmin } from "./support/admin";
import { named } from "./support/owner";
import { phnomPenhDate, Seed, token } from "./support/seed";
import { expectAccessiblePage, requireApi } from "./support/ui";

const catalogs = { en, km };

test.beforeEach(async ({ page }) => requireApi(page));

for (const locale of ["en", "km"] as const) {
  test(`TC-179: admin and reset pages have no detectable WCAG violations and reflow at 320 px (${locale})`, async ({
    page,
    request,
  }) => {
    test.slow();
    const seed = new Seed(request);
    const word = token();
    const restaurant = await seed.bookable({
      name: `A rather long restaurant name for narrow screens ${word}`,
      image: `Dining room ${word}`,
      exception: { date: phnomPenhDate(10), note: `Holiday ${word}` },
      menu: { section: "Mains", items: [{ name: "Fish amok", price: "8.50" }] },
    });
    const guest = await seed.user();
    const booking = await seed.reservation(guest, restaurant, phnomPenhDate(2), "12:00");
    const messages = catalogs[locale];

    await openAsAdmin(page, request, "", locale);
    const paths = [
      ...ADMIN_PAGES,
      `/restaurants/${restaurant.id}`,
      `/users/${restaurant.owner.id}`,
      `/audit?restaurantId=${restaurant.id}`,
    ];
    for (const path of paths) {
      await page.goto(`/${locale}/admin${path}`);
      if (path === "/reservations") {
        await page.getByLabel(messages.admin.reservations.reference).fill(booking.reference);
        await page.getByRole("button", { name: messages.admin.reservations.find }).click();
        await expect(page.getByRole("listitem").filter({ hasText: booking.reference })).toBeVisible();
      }
      await expectAccessiblePage(page);
    }

    // The cuisine dialogs are part of the page too: Add with both errors showing, and Rename (CHORE-051).
    await page.goto(`/${locale}/admin/cuisines`);
    const cuisines = messages.admin.cuisines;
    await page.getByRole("button", { name: cuisines.add }).click();
    await page.getByRole("dialog").getByRole("button", { name: cuisines.add }).click();
    await expect(page.getByRole("dialog").getByText(cuisines.nameError)).toHaveCount(2);
    await expectAccessiblePage(page);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: new RegExp(`^${cuisines.rename}`) }).first().click();
    await expect(page.getByRole("dialog").getByLabel(cuisines.nameEn)).toBeFocused();
    await expectAccessiblePage(page);
    await page.keyboard.press("Escape");

    // A shown password link and a dialog are part of the page too.
    await page.goto(`/${locale}/admin/users/${guest.id}`);
    await page.getByRole("button", { name: messages.admin.users.passwordLink }).click();
    await page.getByRole("dialog").getByRole("button", { name: messages.admin.users.passwordLink }).click();
    const link = page.getByLabel(messages.admin.users.link, { exact: true });
    await expect(link).toBeVisible();
    await expectAccessiblePage(page);
    const url = await link.inputValue();

    await page.context().clearCookies();
    await page.goto(url.replace(/\/(en|km)\//, `/${locale}/`));
    await expect(page.getByLabel(messages.reset.password, { exact: true })).toBeVisible();
    await expectAccessiblePage(page);
  });
}

/** Presses Tab until the target has focus; every stop on the way must show a focus outline (NFR-006). */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      return { outline: getComputedStyle(el).outlineStyle, html: el.outerHTML.slice(0, 120) };
    });
    if (focused) expect(focused.outline, `no focus outline on ${focused.html}`).not.toBe("none");
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
  }
  throw new Error(`Tab never reached ${target}`);
}

test("TC-180: reject, suspend, cancel and a bad reset form work with the keyboard only", async ({ page, request }) => {
  test.slow();
  const seed = new Seed(request);
  const word = token();
  const cuisine = await seed.cuisine(`Cuisine ${word}`);
  const waiting = await seed.restaurant({ name: `Stall ${word}`, cuisineId: cuisine.id, approve: false });
  const restaurant = await seed.bookable();
  const guest = await seed.user();
  const booking = await seed.reservation(guest, restaurant, phnomPenhDate(2), "12:00");
  const press = (key: string) => page.keyboard.press(key);
  const dialog = page.getByRole("dialog");

  /** Opens the dialog, leaves it once with Escape, then confirms with a reason. */
  async function confirmWithReason(trigger: Locator, confirm: string, done: string) {
    await tabTo(page, trigger);
    await press("Enter");
    await expect(dialog.getByRole("textbox")).toBeFocused();
    await press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await press("Enter");
    await page.keyboard.type(`Because ${word}`);
    await tabTo(page, dialog.getByRole("button", { name: confirm, exact: true }));
    await press("Enter");
    await expect(page.getByRole("status").filter({ hasText: done })).toBeFocused();
  }

  await openAsAdmin(page, request, `/restaurants/${waiting.id}`);
  await confirmWithReason(page.getByRole("button", { name: "Reject", exact: true }), "Reject", "The restaurant is rejected.");

  await page.goto("/en/admin/reservations");
  await page.getByLabel("Booking reference").fill(booking.reference);
  await press("Enter");
  await confirmWithReason(
    page.getByRole("button", { name: named("Cancel reservation", `${restaurant.name} 12:00 ${guest.displayName}`) }),
    "Cancel reservation",
    "The reservation is cancelled.",
  );

  await page.goto(`/en/admin/users/${guest.id}`);
  await confirmWithReason(
    page.getByRole("button", { name: "Suspend account" }),
    "Suspend account",
    "The account is suspended.",
  );

  await page.context().clearCookies();
  await page.goto("/en/reset-password#token=not-a-real-code");
  const password = page.getByLabel("New password", { exact: true });
  await tabTo(page, password);
  await page.keyboard.type("short");
  await press("Enter");
  await expect(password).toBeFocused();
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await expect(password).toHaveAccessibleDescription(/Use 10 to 72 characters\./);
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
});

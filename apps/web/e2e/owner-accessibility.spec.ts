import { expect, test, type Locator, type Page } from "@playwright/test";

import { en } from "../src/lib/i18n/messages/en";
import { km } from "../src/lib/i18n/messages/km";
import { named, openAsOwner, OWNER_SECTIONS, ownerPath } from "./support/owner";
import { phnomPenhDate, Seed, token } from "./support/seed";
import { expectAccessiblePage, requireApi, signIn } from "./support/ui";

const catalogs = { en, km };

test.beforeEach(async ({ page }) => requireApi(page));

for (const locale of ["en", "km"] as const) {
  test(`TC-145: owner pages have no detectable WCAG violations and reflow at 320 px (${locale})`, async ({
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
    await seed.reservation(await seed.user(), restaurant, phnomPenhDate(2), "12:00");
    const messages = catalogs[locale];

    await openAsOwner(page, restaurant, "", locale);
    for (const section of OWNER_SECTIONS) {
      await page.goto(ownerPath(restaurant, section, locale));
      if (section === "/reservations") {
        await page.getByLabel(messages.owner.reservations.to).fill(phnomPenhDate(2));
        await page.getByLabel(messages.owner.reservations.from).fill(phnomPenhDate(2));
        await expect(page.getByRole("listitem").filter({ hasText: "12:00" })).toBeVisible();
      }
      if (section === "/analytics") {
        await page.getByLabel(messages.owner.reservations.to).fill(phnomPenhDate(2));
        await page.getByRole("button", { name: messages.owner.analytics.show }).click();
        await expect(page.getByRole("table")).toBeVisible();
      }
      await expectAccessiblePage(page);
    }
    for (const path of [`/${locale}/owner`, `/${locale}/owner/restaurants/new`]) {
      await page.goto(path);
      await expectAccessiblePage(page);
    }

    const owner = await seed.user("RESTAURANT_OWNER");
    await page.context().clearCookies();
    await signIn(page, owner.email, "/en/owner");
    await page.goto(`/${locale}/owner`);
    await expectAccessiblePage(page);
  });
}

for (const locale of ["en", "km"] as const) {
  test(`TC-235: the owner booking form has no detectable WCAG violations, reflows and links its errors (${locale})`, async ({
    page,
    request,
  }) => {
    const seed = new Seed(request);
    const restaurant = await seed.bookable({ tables: [2, 4] });
    const messages = catalogs[locale].owner.booking;

    await openAsOwner(page, restaurant, "/reservations", locale);
    await page.getByRole("button", { name: messages.open }).click();
    const form = page.getByRole("form", { name: messages.title });
    await expect(form.getByRole("radio", { name: messages.phone })).toBeChecked();
    await expectAccessiblePage(page);

    await form.getByLabel(messages.partySize).fill("");
    await form.getByRole("button", { name: messages.save }).click();
    const name = form.getByLabel(messages.guestName);
    await expect(name).toBeFocused();
    for (const [field, error] of [
      [name, messages.errors.guestName],
      [form.getByLabel(messages.time), messages.errors.time],
      [form.getByLabel(messages.partySize), messages.errors.partySize],
    ] as const) {
      await expect(field).toHaveAttribute("aria-invalid", "true");
      // The error replaces the hint, so it is the whole description.
      await expect(field).toHaveAccessibleDescription(error);
    }
    // Focus scrolled the page; the "back" link then sits under the sticky header, which axe counts as overlapping
    // targets. The focused field itself stays clear of the header (scroll-padding-top in globals.css).
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectAccessiblePage(page);
  });
}

/** Presses Tab until the target has focus; every stop on the way must show a focus outline (NFR-006). */
async function tabTo(page: Page, target: Locator) {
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

test("TC-146: tables, menu, cancellation and form errors work with the keyboard only", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable({ menu: { section: "Mains", items: [{ name: "Amok", price: "8.50" }] } });
  const guest = await seed.user();
  await seed.reservation(guest, restaurant, phnomPenhDate(2), "12:00");
  const press = (key: string) => page.keyboard.press(key);

  await openAsOwner(page, restaurant, "/tables");
  // An invalid form: the errors are tied to their fields and the first one takes the focus.
  const label = page.getByLabel("Table name or number");
  await expect(label).toBeVisible();
  await tabTo(page, page.getByRole("button", { name: "Add table" }));
  await press("Enter");
  await expect(label).toBeFocused();
  await expect(label).toHaveAttribute("aria-invalid", "true");
  await expect(label).toHaveAccessibleDescription("Use 1 to 20 characters.");
  await page.keyboard.type("Window");
  await tabTo(page, page.getByLabel("Seats"));
  await page.keyboard.type("2");
  await press("Enter");
  await expect(page.getByRole("heading", { name: "Table Window" })).toBeVisible();

  await page.goto(ownerPath(restaurant, "/menu"));
  const add = page.getByRole("button", { name: named("Add dish", "Mains") });
  await expect(add).toBeVisible();
  await tabTo(page, add);
  await press("Enter");
  await expect(page.getByLabel("Dish name")).toBeFocused();
  await page.keyboard.type("Lok lak");
  await press("Tab");
  await page.keyboard.type("7.5");
  await press("Enter");
  await expect(page.getByRole("listitem").filter({ hasText: "Lok lak" })).toContainText("$7.50");
  await expect(add).toBeFocused();

  const up = page.getByRole("button", { name: named("Move up", "Lok lak") });
  await tabTo(page, up);
  await press("Enter");
  // It is first now, so "Move up" is disabled and the focus moves to "Move down" of the same dish.
  await expect(page.getByRole("button", { name: named("Move down", "Lok lak") })).toBeFocused();
  await expect(up).toBeDisabled();

  await page.goto(ownerPath(restaurant, "/reservations"));
  const to = page.getByLabel("To", { exact: true });
  await to.fill(phnomPenhDate(2));
  await page.getByLabel("From", { exact: true }).fill(phnomPenhDate(2));
  const cancel = page.getByRole("button", { name: named("Cancel booking", `12:00 ${guest.displayName}`) });
  await expect(cancel).toBeVisible();
  await tabTo(page, cancel);
  await press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox")).toBeFocused();
  await press("Escape");
  await expect(dialog).toBeHidden();
  await expect(cancel).toBeFocused();
  await press("Enter");
  await page.keyboard.type(`Closed ${token()}`);
  await tabTo(page, dialog.getByRole("button", { name: "Cancel booking" }));
  await press("Enter");
  await expect(page.getByRole("status")).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("Reservation cancelled.");
});

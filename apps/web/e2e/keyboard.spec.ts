import { expect, test, type Locator, type Page } from "@playwright/test";

import { PASSWORD, phnomPenhDate, Seed, token } from "./support/seed";
import { requireApi } from "./support/ui";

// The date field takes day, month, year in this locale.
test.use({ locale: "en-GB" });

/** Presses Tab until the target has focus; every stop on the way must show a focus outline (NFR-006). */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 60; i++) {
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

test("TC-117: search, book and cancel with the keyboard only", async ({ page, request }) => {
  await requireApi(page);
  const seed = new Seed(request);
  const word = token();
  const restaurant = await seed.bookable({ name: `Bistro ${word}` });
  const customer = await seed.user();
  const press = (key: string) => page.keyboard.press(key);
  const main = page.getByRole("main");

  await page.goto("/en");
  await press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await press("Enter");
  await expect(page.locator("main")).toBeFocused();

  await tabTo(page, page.getByRole("searchbox", { name: "Name or keyword" }));
  await page.keyboard.type(word);
  await press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: "1 restaurant" })).toBeFocused();

  await tabTo(page, main.getByRole("link", { name: restaurant.name }));
  await press("Enter");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(restaurant.name);
  await tabTo(page, main.getByRole("link", { name: "Book a table" }));
  await press("Enter");

  const date = phnomPenhDate(2);
  const [year, month, day] = date.split("-");
  const dateInput = page.getByLabel("Date", { exact: true });
  await tabTo(page, dateInput);
  await page.keyboard.type(`${day}${month}${year}`);
  await expect(dateInput).toHaveValue(date);
  const party = page.getByRole("combobox", { name: "Party size", exact: true });
  await tabTo(page, party);
  await page.keyboard.type("3");
  await expect(party).toHaveValue("3");
  await tabTo(page, page.getByRole("button", { name: "Find times" }));
  await press("Enter");
  await expect(page.getByRole("radio", { name: "10:00" })).toBeVisible();
  await tabTo(page, page.getByRole("radio", { name: "10:00" }));
  await press("Space");
  await press("ArrowRight");
  await expect(page.getByRole("radio", { name: "10:30" })).toBeChecked();
  await tabTo(page, page.getByRole("link", { name: "Continue" }));
  await press("Enter");

  await expect(page).toHaveURL(/\/en\/login\?next=/);
  await tabTo(page, page.getByLabel("Email", { exact: true }));
  await page.keyboard.type(customer.email);
  await tabTo(page, page.getByLabel("Password", { exact: true }));
  await page.keyboard.type(PASSWORD);
  await press("Enter");

  await expect(page.getByRole("heading", { name: "Review your reservation" })).toBeFocused();
  await tabTo(page, page.getByRole("button", { name: "Confirm reservation" }));
  await press("Shift+Tab");
  await expect(page.getByRole("textbox", { name: /Notes for the restaurant/ })).toBeFocused();
  await press("Tab");
  await press("Enter");
  await expect(page.getByRole("heading", { name: "Reservation confirmed" })).toBeFocused();
  await expect(main).toContainText("10:30 (GMT+7)");

  const cancel = page.getByRole("button", { name: "Cancel reservation", exact: true });
  await tabTo(page, cancel);
  await press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox")).toBeFocused();
  await press("Escape");
  await expect(dialog).toBeHidden();
  await expect(cancel).toBeFocused();
  await press("Enter");
  await tabTo(page, dialog.getByRole("button", { name: "Cancel reservation" }));
  await press("Enter");
  await expect(page.getByText("Reservation cancelled.")).toBeFocused();
});

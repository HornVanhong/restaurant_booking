import { expect, test } from "@playwright/test";

import { en } from "../src/lib/i18n/messages/en";
import { km } from "../src/lib/i18n/messages/km";
import { openAsOwner, ownerPath } from "./support/owner";
import { phnomPenhDate, Seed } from "./support/seed";
import { expectAccessiblePage, requireApi } from "./support/ui";

const catalogs = { en, km };

test.beforeEach(async ({ page }) => requireApi(page));

// The e2e stack runs with Telegram on, against the stub Telegram of compose.e2e.yaml (SPEC-011 §7).
for (const locale of ["en", "km"] as const) {
  test(`TC-255: the Telegram alerts page, on and off, is accessible and links to t.me (${locale})`, async ({
    page,
    request,
  }) => {
    const seed = new Seed(request);
    const restaurant = await seed.bookable({});
    const messages = catalogs[locale].owner.alerts;

    await openAsOwner(page, restaurant, "/alerts", locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(catalogs[locale].owner.nav.alerts);
    await expect(page.getByText(messages.none)).toBeVisible();
    await expectAccessiblePage(page);

    await page.getByRole("button", { name: messages.connect }).click();
    const own = page.getByRole("link", { name: messages.privateLink });
    await expect(own).toHaveAttribute("href", /^https:\/\/t\.me\/rb_stub_bot\?start=[A-Za-z0-9_-]{22}$/);
    await expect(own).toHaveAttribute("target", "_blank");
    await expect(page.getByRole("link", { name: messages.groupLink })).toHaveAttribute(
      "href",
      /^https:\/\/t\.me\/rb_stub_bot\?startgroup=[A-Za-z0-9_-]{22}$/,
    );
    await expectAccessiblePage(page);

    // Off: the stack cannot switch the bot off, so the API's answer for a platform without a token is
    // given to the browser here (the API side of it is TelegramOffIT, TC-244).
    await page.route("**/api/v1/owner/restaurants/*/telegram", (route) =>
      route.fulfill({
        json: { enabled: false, available: false, botUsername: null, chats: [], maxChats: 3 },
      }),
    );
    await page.reload();
    await expect(page.getByText(messages.off)).toBeVisible();
    await expect(page.getByRole("button", { name: messages.connect })).toHaveCount(0);
    await expectAccessiblePage(page);
  });
}

test("TC-255: the link in an alert opens the reservations of that day", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable({});
  const date = phnomPenhDate(4);
  const booking = await seed.reservation(await seed.user(), restaurant, date, "12:00");

  await openAsOwner(page, restaurant);
  await page.goto(`${ownerPath(restaurant, "/reservations")}?date=${date}`);
  await expect(page.getByLabel("From", { exact: true })).toHaveValue(date);
  await expect(page.getByLabel("To", { exact: true })).toHaveValue(date);
  await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: booking.reference })).toContainText(
    "12:00",
  );
});

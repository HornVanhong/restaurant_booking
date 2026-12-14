import { expect, test } from "@playwright/test";

import { km } from "../src/lib/i18n/messages/km";
import { openAsOwner, OWNER_SECTIONS, ownerPath } from "./support/owner";
import { phnomPenhDate, Seed, token } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

const SECTION_NAMES = [
  "overview",
  "reservations",
  "analytics",
  "profile",
  "hours",
  "photos",
  "menu",
  "tables",
  "booking",
] as const;

test("TC-144: every owner page is Khmer under /km and keeps restaurant content", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const restaurant = await seed.bookable({
    image: `Dining room ${word}`,
    menu: { section: `Mains ${word}`, items: [{ name: "Fish amok", price: "8.50" }] },
  });
  await seed.reservation(await seed.user(), restaurant, phnomPenhDate(2), "12:00");
  const main = page.getByRole("main");

  await openAsOwner(page, restaurant, "", "km");
  for (const [index, section] of OWNER_SECTIONS.entries()) {
    await page.goto(ownerPath(restaurant, section, "km"));
    await expect(page.locator("html")).toHaveAttribute("lang", "km");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(km.owner.nav[SECTION_NAMES[index]]);
    await expect(main.getByText(restaurant.name, { exact: true })).toBeVisible();
    await expect(main.getByRole("navigation", { name: km.owner.sections })).toBeVisible();
    await expect(page.locator('main [aria-busy="true"]:visible')).toHaveCount(0);
  }

  await page.goto(ownerPath(restaurant, "/menu", "km"));
  await expect(main.getByRole("heading", { name: `Mains ${word}` })).toBeVisible();
  await expect(main.getByText("8.50$")).toBeVisible();

  await page.goto(ownerPath(restaurant, "/reservations", "km"));
  await page.getByLabel(km.owner.reservations.to).fill(phnomPenhDate(2));
  await page.getByLabel(km.owner.reservations.from).fill(phnomPenhDate(2));
  await expect(main.getByRole("listitem").filter({ hasText: "12:00" })).toContainText(/ចន្ទ|អង្គារ|ពុធ|ព្រហស្បតិ៍|សុក្រ|សៅរ៍|អាទិត្យ/);

  await page.goto("/km/owner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(km.owner.title);
  await page.goto("/km/owner/restaurants/new");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(km.owner.newTitle);

  await page.goto(ownerPath(restaurant, "/hours", "km"));
  const english = page.getByRole("link", { name: "English" });
  // Until the page is interactive the link points at the home page (BUG-004); wait for this page's own link.
  await expect(english).toHaveAttribute("href", ownerPath(restaurant, "/hours", "en"));
  await english.click();
  await expect(page).toHaveURL(new RegExp(`${ownerPath(restaurant, "/hours", "en")}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Opening hours");
});

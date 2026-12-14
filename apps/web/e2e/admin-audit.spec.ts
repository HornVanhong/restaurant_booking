import { expect, test } from "@playwright/test";

import { openAsAdmin } from "./support/admin";
import { Seed, token } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-175: the log filtered by restaurant shows who suspended it, when and why", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const reason = `Hygiene ${token()}`;
  const admin = await seed.admin();
  const response = await request.post(`/api/v1/admin/restaurants/${restaurant.id}/suspend`, {
    headers: { Authorization: `Bearer ${admin.token}` },
    data: { reason },
  });
  expect(response.ok()).toBe(true);

  await openAsAdmin(page, request, `/restaurants/${restaurant.id}`);
  await page.getByRole("link", { name: "Audit log of this restaurant" }).click();
  await page.getByLabel("Action").selectOption({ label: "Restaurant suspended" });
  await expect(page.getByRole("status")).toHaveText("1 event");
  const event = page.getByRole("main").getByRole("listitem").filter({ hasText: restaurant.name });
  await expect(event).toContainText("Restaurant suspended");
  await expect(event).toContainText("(Administrator)");
  await expect(event).toContainText(restaurant.name);
  await expect(event).toContainText(reason);
  await expect(event).toContainText(/\d{4}, \d{2}:\d{2}/);
});

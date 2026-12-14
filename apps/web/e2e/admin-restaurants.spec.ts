import { expect, test, type Page } from "@playwright/test";

import { openAsAdmin } from "./support/admin";
import { Seed, token } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

async function decide(page: Page, button: string, reason: string | null, done: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  const dialog = page.getByRole("dialog");
  if (reason) await dialog.getByRole("textbox").fill(reason);
  await dialog.getByRole("button", { name: button, exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: done })).toBeVisible();
}

test("TC-170: approve, reject, suspend and reinstate in the browser", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const cuisine = await seed.cuisine(`Cuisine ${word}`);
  const good = await seed.restaurant({
    name: `Bistro ${word}`,
    cuisineId: cuisine.id,
    approve: false,
    image: `Dining room ${word}`,
    menu: { section: `Mains ${word}`, items: [{ name: "Fish amok", price: "8.50" }] },
  });
  const bad = await seed.restaurant({ name: `Stall ${word}`, cuisineId: cuisine.id, approve: false });
  const publicStatus = async () => (await request.get(`/api/v1/restaurants/${good.slug}`)).status();
  const ownerStatus = async (r: typeof good) => {
    const response = await request.get(`/api/v1/owner/restaurants/${r.id}`, {
      headers: { Authorization: `Bearer ${r.owner.token}` },
    });
    return (await response.json()) as { status: string; statusReason: string | null };
  };

  await openAsAdmin(page, request, "/restaurants");
  await page.getByLabel("Restaurant name").fill(word);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("status")).toHaveText("2 restaurants");
  await page.getByRole("link", { name: good.name }).click();

  // What is being decided on: photos, hours and menu.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(good.name);
  await expect(page.getByRole("img", { name: `Dining room ${word}` })).toBeVisible();
  await expect(page.getByRole("heading", { name: `Mains ${word}` })).toBeVisible();
  await expect(page.getByText("10:00–22:00")).toHaveCount(7);
  expect(await publicStatus()).toBe(404);

  await decide(page, "Approve", null, "The restaurant is approved.");
  expect(await publicStatus()).toBe(200);
  await decide(page, "Suspend restaurant", `Hygiene ${word}`, "The restaurant is suspended.");
  expect(await publicStatus()).toBe(404);
  expect(await ownerStatus(good)).toMatchObject({ status: "SUSPENDED", statusReason: `Hygiene ${word}` });
  await decide(page, "Reinstate", null, "The restaurant is public again.");
  expect(await publicStatus()).toBe(200);

  await page.getByRole("link", { name: "All restaurants" }).click();
  await page.getByLabel("Restaurant name").fill(bad.name);
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("link", { name: bad.name }).click();
  await decide(page, "Reject", `No licence ${word}`, "The restaurant is rejected.");
  expect(await ownerStatus(bad)).toMatchObject({ status: "REJECTED", statusReason: `No licence ${word}` });
});

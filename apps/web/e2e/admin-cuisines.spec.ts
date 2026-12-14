import { expect, test } from "@playwright/test";

import { openAsAdmin } from "./support/admin";
import { named } from "./support/owner";
import { Seed, token } from "./support/seed";
import { requireApi } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-176: add, rename and delete a cuisine; one in use is refused", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const used = await seed.cuisine(`Used ${word}`);
  await seed.restaurant({ name: `Bistro ${word}`, cuisineId: used.id });
  const added = `Added ${word}`;
  const renamed = `Renamed ${word}`;
  const status = page.getByRole("status");

  await openAsAdmin(page, request, "/cuisines");
  await page.getByLabel("Name in English").first().fill(added);
  await page.getByLabel("Name in Khmer").first().fill(`ម្ហូប ${word}`);
  await page.getByRole("button", { name: "Add cuisine" }).click();
  await expect(status).toHaveText("The cuisine is added.");

  await page.getByRole("button", { name: named("Rename", added) }).click();
  const row = page.getByRole("listitem").filter({ hasText: added });
  await row.getByLabel("Name in English").fill(renamed);
  await row.getByRole("button", { name: "Save" }).click();
  await expect(status).toHaveText("The cuisine is renamed.");
  await expect(page.getByRole("listitem").filter({ hasText: renamed })).toBeVisible();

  await page.getByRole("button", { name: named("Delete", renamed) }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(status).toHaveText("The cuisine is deleted.");
  await expect(page.getByRole("listitem").filter({ hasText: renamed })).toHaveCount(0);

  await page.getByRole("button", { name: named("Delete", used.nameEn) }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Restaurants use this cuisine");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: used.nameEn })).toBeVisible();
});

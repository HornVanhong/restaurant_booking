import { expect, test } from "@playwright/test";

import { Seed } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-114: a customer edits the profile and switches to Khmer", async ({ page, request }) => {
  const customer = await new Seed(request).user();
  await signIn(page, customer.email, "/en/account/profile");
  const save = () => page.getByRole("button", { name: "Save changes" }).click();

  await page.getByLabel("Phone", { exact: true }).fill("+85512345678");
  await save();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");

  await page.getByLabel("Full name").fill("Sok Dara");
  await page.getByLabel("Phone", { exact: true }).fill("");
  await page.getByRole("combobox", { name: "Language" }).selectOption("km");
  await save();

  await expect(page).toHaveURL(/\/km\/account\/profile$/);
  // Let the Khmer page finish restoring the session before reloading it.
  await expect(page.getByLabel("ឈ្មោះពេញ")).toHaveValue("Sok Dara");
  await page.reload();
  await expect(page.getByLabel("ឈ្មោះពេញ")).toHaveValue("Sok Dara");
  await expect(page.getByLabel("លេខទូរស័ព្ទ", { exact: true })).toHaveValue("");
  await expect(page.getByRole("combobox", { name: "ភាសា" })).toHaveValue("km");
});

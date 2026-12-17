import { expect, test } from "@playwright/test";

import { km } from "../src/lib/i18n/messages/km";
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

  // Add: the dialog opens on the English field; Cancel and Escape close it without saving and give focus back, and
  // what was typed is gone when it opens again (CHORE-051).
  const add = page.getByRole("button", { name: "Add cuisine" });
  const addDialog = page.getByRole("dialog", { name: "Add a cuisine" });
  await add.click();
  await expect(addDialog.getByLabel("Name in English")).toBeFocused();
  await addDialog.getByLabel("Name in English").fill("Not kept");
  await addDialog.getByRole("button", { name: "Cancel" }).click();
  await expect(addDialog).toBeHidden();
  await expect(add).toBeFocused();
  await add.click();
  await expect(addDialog.getByLabel("Name in English")).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(addDialog).toBeHidden();
  await expect(add).toBeFocused();

  await add.click();
  await addDialog.getByLabel("Name in English").fill(added);
  await addDialog.getByLabel("Name in Khmer").fill(`ម្ហូប ${word}`);
  await addDialog.getByRole("button", { name: "Add cuisine" }).click();
  await expect(addDialog).toBeHidden();
  await expect(status).toHaveText("The cuisine is added.");

  // Rename: the dialog names the cuisine and holds its two names; Save waits for a change.
  const rename = page.getByRole("button", { name: named("Rename", added) });
  const renameDialog = page.getByRole("dialog", { name: `Rename ${added}` });
  await rename.click();
  await expect(renameDialog.getByLabel("Name in English")).toBeFocused();
  await expect(renameDialog.getByLabel("Name in English")).toHaveValue(added);
  await expect(renameDialog.getByLabel("Name in Khmer")).toHaveValue(`ម្ហូប ${word}`);
  await expect(renameDialog.getByRole("button", { name: "Save" })).toBeDisabled();
  await renameDialog.getByLabel("Name in English").fill("Not kept");
  await renameDialog.getByRole("button", { name: "Cancel" }).click();
  await expect(renameDialog).toBeHidden();
  await expect(rename).toBeFocused();
  await rename.click();
  await expect(renameDialog.getByLabel("Name in English")).toHaveValue(added);
  await page.keyboard.press("Escape");
  await expect(renameDialog).toBeHidden();
  await expect(rename).toBeFocused();

  await rename.click();
  await renameDialog.getByLabel("Name in English").fill(renamed);
  await renameDialog.getByRole("button", { name: "Save" }).click();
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

test("TC-176: the dialog checks both names, shows an API error in place and saves once", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const taken = await seed.cuisine(`Taken ${word}`);
  await openAsAdmin(page, request, "/cuisines");

  let posts = 0;
  await page.route("**/api/v1/admin/cuisines", async (route) => {
    if (route.request().method() === "POST") {
      posts += 1;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    await route.continue();
  });

  await page.getByRole("button", { name: "Add cuisine" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a cuisine" });
  const english = dialog.getByLabel("Name in English");
  const khmer = dialog.getByLabel("Name in Khmer");
  const save = dialog.getByRole("button", { name: "Add cuisine" });
  const tooShort = dialog.getByText("Enter 1 to 60 characters.");

  await save.click();
  await expect(tooShort).toHaveCount(2);
  await expect(english).toBeFocused();
  await expect(english).toHaveAttribute("aria-invalid", "true");

  await english.fill("a".repeat(61));
  await khmer.fill(`ម្ហូប ${word}`);
  await save.click();
  await expect(tooShort).toHaveCount(1);
  await expect(english).toHaveAttribute("aria-invalid", "true");
  await expect(khmer).not.toHaveAttribute("aria-invalid", "true");
  expect(posts).toBe(0);

  // An API refusal stays in the dialog, in words, and the names stay for a second try.
  await english.fill(taken.nameEn);
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("Another cuisine already has this name.");
  await expect(english).toHaveValue(taken.nameEn);
  expect(posts).toBe(1);

  // Two quick presses send one request: the button is off while the answer is on its way.
  await english.fill(`Once ${word}`);
  await save.dblclick();
  await expect(page.getByRole("status")).toHaveText("The cuisine is added.");
  await expect(dialog).toBeHidden();
  expect(posts).toBe(2);
  await expect(page.getByRole("listitem").filter({ hasText: `Once ${word}` })).toHaveCount(1);
});

test("TC-176: search narrows the directory by either name, without another request", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const alpha = await seed.cuisine(`Alpha ${word}`);
  const beta = await seed.cuisine(`Crème ${word}`);
  await openAsAdmin(page, request, "/cuisines");
  const row = (name: string) => page.getByRole("listitem").filter({ hasText: name });
  const search = page.getByRole("searchbox", { name: "Search cuisines" });
  await expect(row(alpha.nameEn)).toBeVisible();

  let loads = 0;
  page.on("request", (r) => {
    if (r.method() === "GET" && r.url().includes("/api/v1/admin/cuisines")) loads += 1;
  });

  await search.fill(`ALPHA ${word}`);
  await expect(row(alpha.nameEn)).toBeVisible();
  await expect(row(beta.nameEn)).toHaveCount(0);
  await expect(page.getByText(/^1 of \d+ cuisines$/)).toBeVisible();

  await search.fill(`creme ${word}`);
  await expect(row(beta.nameEn)).toBeVisible();
  await expect(row(alpha.nameEn)).toHaveCount(0);

  await search.fill(`ម្ហូប Alpha ${word}`);
  await expect(row(alpha.nameEn)).toBeVisible();
  await expect(row(beta.nameEn)).toHaveCount(0);

  await search.fill(`nothing-${word}`);
  await expect(page.getByText(`No cuisines match “nothing-${word}”.`)).toBeVisible();
  await expect(row(alpha.nameEn)).toHaveCount(0);
  await page.getByRole("button", { name: "Show all cuisines" }).click();
  await expect(search).toHaveValue("");
  await expect(row(alpha.nameEn)).toBeVisible();
  await expect(row(beta.nameEn)).toBeVisible();

  await search.fill(word);
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  expect(loads).toBe(0);
});

test("TC-176: the cuisine dialogs are Khmer under /km", async ({ page, request }) => {
  const seed = new Seed(request);
  const cuisine = await seed.cuisine(`Khmer dialog ${token()}`);
  await openAsAdmin(page, request, "/cuisines", "km");
  const t = km.admin.cuisines;

  await page.getByRole("button", { name: t.add }).click();
  const dialog = page.getByRole("dialog", { name: t.addTitle });
  await expect(dialog.getByLabel(t.nameEn)).toBeFocused();
  await dialog.getByRole("button", { name: t.add }).click();
  await expect(dialog.getByText(t.nameError)).toHaveCount(2);
  await dialog.getByRole("button", { name: t.cancel }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: new RegExp(`^${t.rename}\\s*: ${cuisine.nameEn}$`) }).click();
  const rename = page.getByRole("dialog", { name: t.renameTitle.replace("{name}", cuisine.nameEn) });
  await expect(rename.getByLabel(t.nameKm)).toHaveValue(`ម្ហូប ${cuisine.nameEn}`);
  await page.keyboard.press("Escape");
  await expect(rename).toBeHidden();
});

import { expect, test, type Page } from "@playwright/test";

import { named, openAsOwner } from "./support/owner";
import { Seed, token } from "./support/seed";
import { requireApi } from "./support/ui";

/** 1×1 PNG. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test.beforeEach(async ({ page }) => requireApi(page));

async function upload(page: Page, description: string, count: number) {
  const form = page.locator("form").filter({ has: page.getByLabel("Photo file") });
  await form.getByLabel("Photo file").setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: PNG });
  await form.getByLabel("Description").fill(description);
  await form.getByRole("button", { name: "Upload photo" }).click();
  await expect(page.getByText(`${count} of 20 photos`)).toBeVisible();
}

const alts = (page: Page) =>
  page.getByRole("main").locator("img").evaluateAll((images) => images.map((i) => i.getAttribute("alt")));

test("TC-138: photos are uploaded, described, ordered, given a cover and deleted", async ({ page, request }) => {
  const restaurant = await new Seed(request).bookable();
  const word = token();
  const [first, second, third] = [`Room ${word}`, `Terrace ${word}`, `Kitchen ${word}`];

  await openAsOwner(page, restaurant, "/photos");
  await upload(page, first, 1);
  await upload(page, second, 2);
  await upload(page, third, 3);

  await page.getByRole("button", { name: named("Set as cover", "Photo 2") }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Cover photo" }).getByRole("img")).toHaveAttribute(
    "alt",
    second,
  );
  await page.getByRole("button", { name: named("Move up", "Photo 3") }).click();
  await expect.poll(() => alts(page)).toEqual([first, third, second]);

  await page.getByRole("button", { name: named("Delete", "Photo 1") }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("2 of 20 photos")).toBeVisible();

  const renamed = `Garden ${word}`;
  const photo = page.getByRole("listitem").filter({ hasText: "Photo 1" });
  await photo.getByLabel("Description").fill(renamed);
  await photo.getByRole("button", { name: named("Save description", "Photo 1") }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await page.goto(`/en/restaurants/${restaurant.slug}`);
  // The public page puts the cover first, then the owner's order.
  await expect.poll(() => alts(page)).toEqual([second, renamed]);
});

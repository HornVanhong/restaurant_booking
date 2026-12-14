import { expect, test } from "@playwright/test";

import { adminDecision, named, openAsOwner, ownerPath } from "./support/owner";
import { phnomPenhDate, Seed, token } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

test("TC-135: create a restaurant, complete it, submit it and see the review result", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const cuisine = await seed.cuisine(`Cuisine ${word}`);
  const owner = await seed.user("RESTAURANT_OWNER");
  const name = `Bistro ${word}`;
  const main = page.getByRole("main");

  await signIn(page, owner.email, "/en/owner");
  await expect(main.getByText("You have no restaurants yet.")).toBeVisible();
  await main.getByRole("link", { name: "Add your first restaurant" }).click();
  await page.getByRole("textbox", { name: "Restaurant name" }).fill(name);
  await page.getByRole("button", { name: "Create restaurant" }).click();

  await expect(page).toHaveURL(/\/en\/owner\/restaurants\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").at(-1)!;
  await expect(main.getByRole("listitem").filter({ hasText: "Phone number" })).toContainText("Missing");
  await expect(main.getByRole("listitem").filter({ hasText: "At least one active table" })).toContainText("Missing");

  await main.getByRole("button", { name: "Submit for review" }).click();
  await expect(main.getByRole("alert")).toContainText("missing some details");

  await page.goto(ownerPath({ id }, "/profile"));
  await page.getByRole("textbox", { name: "Phone" }).fill("+85512345678");
  await page.getByRole("textbox", { name: "Street address" }).fill("12 Street 240");
  await page.getByRole("combobox", { name: "City or province" }).selectOption("KH-12");
  await page.getByRole("checkbox", { name: cuisine.nameEn }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  await page.goto(ownerPath({ id }, "/hours"));
  await page.getByRole("button", { name: named("Add hours", "Monday") }).click();
  await page.getByRole("button", { name: "Save weekly hours" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await page.goto(ownerPath({ id }));
  await expect(main.getByRole("listitem").filter({ hasText: "Phone number" })).toContainText("Done");
  await main.getByRole("button", { name: "Submit for review" }).click();
  await expect(main.getByRole("status")).toHaveText("Submitted for review.");
  await expect(main.getByText("Waiting for review").first()).toBeVisible();

  await adminDecision(request, id, "approve");
  await page.reload();
  await main.getByRole("link", { name: "View public page" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
});

test("TC-135: a rejected restaurant shows the reason and can be submitted again", async ({ page, request }) => {
  const seed = new Seed(request);
  const word = token();
  const cuisine = await seed.cuisine(`Cuisine ${word}`);
  const restaurant = await seed.restaurant({ name: `Bistro ${word}`, cuisineId: cuisine.id, approve: false });
  await adminDecision(request, restaurant.id, "reject", `Add photos ${word}`);

  await openAsOwner(page, restaurant);
  const main = page.getByRole("main");
  await expect(main.getByText("Changes needed").first()).toBeVisible();
  await expect(main.getByText(`Add photos ${word}`)).toBeVisible();
  await main.getByRole("button", { name: "Submit for review" }).click();
  await expect(main.getByRole("status")).toHaveText("Submitted for review.");
});

test("TC-136: edits are public at once, and the time zone is locked by upcoming bookings", async ({
  page,
  request,
}) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  await seed.reservation(await seed.user(), restaurant, phnomPenhDate(3), "12:00");
  const renamed = `Kitchen ${token()}`;

  await openAsOwner(page, restaurant, "/profile");
  await page.getByRole("textbox", { name: "Restaurant name" }).fill(renamed);
  await page.getByRole("textbox", { name: "Phone" }).fill("+85598765432");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");

  await page.getByRole("combobox", { name: "Time zone" }).selectOption("Asia/Bangkok");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("upcoming reservations");
  await expect(page.getByRole("combobox", { name: "Time zone" })).toHaveValue("Asia/Bangkok");

  await page.goto(`/en/restaurants/${restaurant.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(renamed);
  await expect(page.getByRole("link", { name: "+85598765432" })).toBeVisible();
});

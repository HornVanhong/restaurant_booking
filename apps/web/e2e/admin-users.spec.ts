import { expect, test, type Page } from "@playwright/test";

import { loginStatus, openAsAdmin } from "./support/admin";
import { PASSWORD, Seed, token, uniqueEmail } from "./support/seed";
import { requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

async function findUser(page: Page, email: string) {
  await page.getByLabel("Name or email").fill(email);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("status")).toHaveText("1 account");
  await page.getByRole("listitem").filter({ hasText: email }).getByRole("link").click();
}

async function choosePassword(page: Page, link: string, password: string) {
  await page.context().clearCookies();
  await page.goto(link);
  await page.getByLabel("New password", { exact: true }).fill(password);
  await expect(page).not.toHaveURL(/token/);
  await page.getByLabel("New password again").fill(password);
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("status")).toHaveText("Your password is set. Sign in with it.");
}

test("TC-171: find a user, suspend them, then let them back", async ({ page, request }) => {
  const seed = new Seed(request);
  const restaurant = await seed.bookable();
  const { email, displayName } = restaurant.owner;

  await openAsAdmin(page, request, "/users");
  await findUser(page, email);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(displayName);
  await expect(page.getByRole("link", { name: restaurant.name })).toBeVisible();

  await page.getByRole("button", { name: "Suspend account" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("does not suspend its restaurants");
  await dialog.getByRole("textbox").fill("Complaints");
  await dialog.getByRole("button", { name: "Suspend account" }).click();
  await expect(page.getByRole("status")).toHaveText("The account is suspended.");
  expect(await loginStatus(request, email, PASSWORD)).toBe(403);
  // The restaurant is decided separately (SPEC-006 §9.1).
  expect((await request.get(`/api/v1/restaurants/${restaurant.slug}`)).status()).toBe(200);

  await page.getByRole("button", { name: "Reactivate account" }).click();
  await dialog.getByRole("button", { name: "Reactivate account" }).click();
  await expect(page.getByRole("status")).toHaveText("The account is active again.");
  expect(await loginStatus(request, email, PASSWORD)).toBe(200);
});

test("TC-172: reset a password by link and create an administrator", async ({ page, request }) => {
  const seed = new Seed(request);
  const customer = await seed.user();
  const newPassword = `a new passphrase ${token()}`;

  await openAsAdmin(page, request, "/users");
  await findUser(page, customer.email);
  await page.getByRole("button", { name: "Create password link" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Create password link" }).click();
  const link = await page.getByLabel("Link", { exact: true }).inputValue();
  expect(link).toContain("/en/reset-password#token=");

  await page.goto("/en/admin/users/new");
  const email = uniqueEmail("admin");
  await page.getByLabel("Full name").fill("Second Admin");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Create administrator" }).click();
  const adminLink = await page.getByLabel("Link", { exact: true }).inputValue();

  await choosePassword(page, link, newPassword);
  expect(await loginStatus(request, customer.email, PASSWORD)).toBe(401);
  await signIn(page, customer.email, "/en/account", newPassword);

  await choosePassword(page, adminLink, newPassword);
  await signIn(page, email, "/en/admin", newPassword);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Overview");

  // A link works once.
  await page.context().clearCookies();
  await page.goto(link);
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("New password again").fill(newPassword);
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("can't be used any more");
});

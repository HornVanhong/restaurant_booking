import { expect, test } from "@playwright/test";

/**
 * Full-stack auth flows (SPEC-001 TC-034, TC-035). Needs the API and database running:
 *   docker compose up -d db api
 */
test.beforeAll(async ({ request }) => {
  const ready = await request.get("/healthz/ready");
  expect(ready.status(), "API not ready: run `docker compose up -d db api` first").toBe(200);
});

function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

test("TC-034: customer registers, stays signed in after reload, and signs out", async ({ page }) => {
  const email = uniqueEmail("customer");

  await page.goto("/register");
  await page.getByLabel("Full name").fill("Dara Sok");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByTestId("account-email")).toHaveText(email);

  // The access token lives only in memory; a reload restores the session from the HttpOnly refresh cookie.
  await page.reload();
  await expect(page.getByTestId("account-email")).toHaveText(email);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount$/);
});

test("TC-035: owner reaches the owner area but not the admin area", async ({ page }) => {
  await page.goto("/register?type=owner");
  await expect(page.getByLabel("I own a restaurant")).toBeChecked();
  await page.getByLabel("Full name").fill("Owner One");
  await page.getByLabel("Email").fill(uniqueEmail("owner"));
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/owner$/);
  await expect(page.getByRole("heading", { name: "My restaurants" })).toBeVisible();

  await page.goto("/admin");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("You don’t have access to this page");
});

test("TC-033: wrong password shows an accessible error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(uniqueEmail("nobody"));
  await page.getByLabel("Password").fill("wrong password");
  await page.getByRole("button", { name: "Sign in" }).click();

  // Scoped to <main>: Next.js adds its own empty role="alert" route announcer.
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Email or password is incorrect.");
  await expect(page).toHaveURL(/\/login$/);
});

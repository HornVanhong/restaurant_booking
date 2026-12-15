import { expect, test } from "@playwright/test";

import { PASSWORD, uniqueEmail } from "./support/seed";
import { requireApi, signOut } from "./support/ui";

/** Full-stack auth flows (SPEC-001 TC-033..TC-035) on localized paths (SPEC-004 TC-119). */
test.beforeEach(async ({ page }) => requireApi(page));

test("TC-034: customer registers, stays signed in after reload, and signs out", async ({ page }) => {
  const email = uniqueEmail("customer");

  await page.goto("/register");
  await expect(page).toHaveURL(/\/en\/register$/);
  await page.getByLabel("Full name").fill("Dara Sok");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByTestId("account-email")).toHaveText(email);

  // The access token lives only in memory; a reload restores the session from the HttpOnly refresh cookie.
  await page.reload();
  await expect(page.getByTestId("account-email")).toHaveText(email);

  await signOut(page);
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

  await page.goto("/account");
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Faccount$/);
});

test("TC-149: a reload that loses the renewed cookie keeps the user signed in", async ({ page, context }) => {
  const email = uniqueEmail("customer");
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Dara Sok");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByTestId("account-email")).toHaveText(email);

  const refreshCookie = async () => (await context.cookies()).find((c) => c.name === "rb_refresh")!;
  const old = await refreshCookie();
  await page.reload();
  await expect(page.getByTestId("account-email")).toHaveText(email);
  expect((await refreshCookie()).value).not.toBe(old.value);

  // As if the reload had dropped the response: the browser still holds the cookie the server already exchanged.
  await context.addCookies([old]);
  await page.reload();
  await expect(page.getByTestId("account-email")).toHaveText(email);
  await expect(page).toHaveURL(/\/en\/account$/);
});

test("TC-035: owner reaches the owner area but not the admin area", async ({ page }) => {
  await page.goto("/register?type=owner");
  await expect(page).toHaveURL(/\/en\/register\?type=owner$/);
  await expect(page.getByLabel("I own a restaurant")).toBeChecked();
  await page.getByLabel("Full name").fill("Owner One");
  await page.getByLabel("Email").fill(uniqueEmail("owner"));
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/en\/owner$/);
  await expect(page.getByRole("heading", { name: "My restaurants" })).toBeVisible();

  await page.goto("/admin");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("You don’t have access to this page");
});

test("TC-033: wrong password shows an accessible error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(uniqueEmail("nobody"));
  await page.getByLabel("Password", { exact: true }).fill("wrong password");
  await page.getByRole("button", { name: "Sign in" }).click();

  // Scoped to <main>: Next.js adds its own empty role="alert" route announcer.
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Email or password is incorrect.");
  await expect(page).toHaveURL(/\/en\/login$/);
});

test("TC-119: links without a language redirect to the localized page", async ({ request }) => {
  const cases = {
    "/": "/en",
    "/login": "/en/login",
    "/account": "/en/account",
    "/register?type=owner": "/en/register?type=owner",
  };
  for (const [from, to] of Object.entries(cases)) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(307);
    const location = new URL(response.headers()["location"], "http://localhost");
    expect(location.pathname + location.search, from).toBe(to);
  }
});

import { expect, test } from "@playwright/test";

test("home page renders in the default language", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/en$/);
  await expect(page).toHaveTitle("Restaurant Booking Platform");
  // The place name flips through provinces on screen; the heading's name for assistive technology does not change.
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Discover the Best Restaurants in Cambodia");
});

test("liveness endpoint reports UP", async ({ request }) => {
  const res = await request.get("/healthz");

  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ status: "UP" });
});

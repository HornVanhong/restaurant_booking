import { expect, test, type Page } from "@playwright/test";

import { ADMIN_PAGES } from "./support/admin";
import { OWNER_SECTIONS, ownerPath } from "./support/owner";
import { phnomPenhDate, Seed } from "./support/seed";
import { chooseTime, requireApi, signIn } from "./support/ui";

test.beforeEach(async ({ page }) => requireApi(page));

const PUBLIC = ["", "/restaurants", "/login", "/register", "/reset-password"];

test("TC-189: every page is sent with the security headers", async ({ request }) => {
  const restaurant = await new Seed(request).bookable();
  const paths = [
    ...PUBLIC,
    `/restaurants/${restaurant.slug}`,
    "/account",
    "/account/reservations",
    ...["", "/restaurants/new"].map((p) => `/owner${p}`),
    ownerPath(restaurant, "").replace("/en", ""),
    ...ADMIN_PAGES.map((p) => `/admin${p}`),
  ];
  const urls = ["en", "km"].flatMap((locale) => paths.map((path) => `/${locale}${path}`));
  // Also what is not a page: a redirect, an unknown address and the health check.
  for (const url of [...urls, "/", "/en/nothing-here", "/healthz"]) {
    const headers = (await request.get(url, { maxRedirects: 0 })).headers();
    const policy = headers["content-security-policy"];
    expect(policy, url).toContain("default-src 'self'");
    expect(policy, url).toContain("frame-ancestors 'none'");
    expect(policy, url).not.toContain("unsafe-eval");
    expect(headers["x-frame-options"], url).toBe("DENY");
    expect(headers["x-content-type-options"], url).toBe("nosniff");
    expect(headers["referrer-policy"], url).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"], url).toBe("camera=(), microphone=(), geolocation=()");
  }
});

/** Collects what the browser blocks, from the first script of every page. */
async function recordViolations(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.exposeFunction("reportViolation", (text: string) => violations.push(text));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const report = (window as unknown as { reportViolation: (text: string) => void }).reportViolation;
      report(`${e.violatedDirective} ${e.blockedURI} on ${location.pathname}`);
    });
  });
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && violations.push(m.text()));
  return violations;
}

test("TC-190: the policy blocks nothing the pages need", async ({ page, request }) => {
  test.slow();
  const seed = new Seed(request);
  const restaurant = await seed.bookable({ image: "Dining room", menu: { section: "Mains", items: [{ name: "Amok", price: "8.50" }] } });
  const guest = await seed.user();
  const violations = await recordViolations(page);
  const visit = async (path: string) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('main [aria-busy="true"]:visible')).toHaveCount(0);
  };

  for (const locale of ["en", "km"]) {
    for (const path of PUBLIC) await visit(`/${locale}${path}`);
    await visit(`/${locale}/restaurants/${restaurant.slug}`);
  }
  // A booking: fetches, the signed-in session and client navigation.
  await signIn(page, guest.email, `/en/restaurants/${restaurant.slug}`);
  await chooseTime(page, phnomPenhDate(2), "12:00");
  await page.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm reservation" }).click();
  await expect(page.getByRole("heading", { name: "Reservation confirmed" })).toBeVisible();
  await visit("/en/account/reservations");

  await page.context().clearCookies();
  await signIn(page, restaurant.owner.email, ownerPath(restaurant));
  for (const section of OWNER_SECTIONS) await visit(ownerPath(restaurant, section));

  await page.context().clearCookies();
  const admin = seed.adminCredentials();
  await signIn(page, admin.email, "/en/admin", admin.password);
  for (const path of [...ADMIN_PAGES, `/restaurants/${restaurant.id}`]) await visit(`/en/admin${path}`);

  expect(violations).toEqual([]);

  // The check itself works: an image from another site is blocked and reported.
  await page.evaluate(() => {
    document.body.appendChild(new Image()).src = "https://outside.invalid/pixel.png";
  });
  await expect.poll(() => violations.join()).toContain("img-src https://outside.invalid");
});

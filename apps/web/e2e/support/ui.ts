import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

import { PASSWORD } from "./seed";

/** Every e2e file needs the real API and database. */
export async function requireApi(page: { request: Page["request"] }) {
  const ready = await page.request.get("/healthz/ready");
  expect(ready.status(), "API not ready: see README for the e2e stack command").toBe(200);
}

/** Signs in through the form. `next` is where the form should send the browser afterwards. */
export async function signIn(page: Page, email: string, next?: string, password = PASSWORD) {
  await page.goto(`/en/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** On a restaurant page: choose date, party and time. Returns after the time is selected. */
export async function chooseTime(page: Page, date: string, time: string, party = 2) {
  await page.getByLabel("Date", { exact: true }).fill(date);
  await page.getByRole("combobox", { name: "Party size", exact: true }).selectOption(String(party));
  await page.getByRole("button", { name: "Find times" }).click();
  await page.getByRole("radio", { name: time }).check();
}

export async function expectAccessiblePage(page: Page) {
  // Wait for client-rendered content so the scan sees the finished page.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('main [aria-busy="true"]:visible')).toHaveCount(0);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.help} [${v.nodes.map((n) => n.target.join(" ")).join(", ")}]`),
    page.url(),
  ).toEqual([]);

  // Reflow (SPEC-004 §2.9): no sideways scrolling at 320 px.
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: viewport.height });
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${page.url()} at 320 px`).toBeLessThanOrEqual(320);
  await page.setViewportSize(viewport);
}

/** Follows a page link in the site header. Below 1024 px those links sit in the header's menu (CHORE-024). */
export async function followHeaderLink(page: Page, name: string) {
  const header = page.locator("header nav");
  const link = header.getByRole("link", { name, exact: true });
  if (!(await link.isVisible())) await header.locator("summary").last().click();
  await link.click();
}

/** Signs out from the account menu in the site header (CHORE-024). */
export async function signOut(page: Page) {
  await page.locator("header nav summary").first().click();
  await page.getByRole("button", { name: "Sign out" }).click();
}

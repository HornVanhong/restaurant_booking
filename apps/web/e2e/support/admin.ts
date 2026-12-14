import { expect, type APIRequestContext, type Page } from "@playwright/test";

import { Seed } from "./seed";
import { signIn } from "./ui";

export const ADMIN_PAGES = ["", "/restaurants", "/users", "/users/new", "/reservations", "/audit", "/cuisines"];

/** Signs the bootstrap administrator in through the form and opens an administrator page. */
export async function openAsAdmin(page: Page, request: APIRequestContext, path = "", locale = "en") {
  const { email, password } = new Seed(request).adminCredentials();
  await signIn(page, email, `/${locale}/admin${path}`, password);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

export async function adminGet<T>(request: APIRequestContext, path: string): Promise<T> {
  const admin = await new Seed(request).admin();
  const response = await request.get(`/api/v1/admin${path}`, { headers: { Authorization: `Bearer ${admin.token}` } });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json()) as T;
}

/** Status the API answers when someone signs in. */
export async function loginStatus(request: APIRequestContext, email: string, password: string): Promise<number> {
  return (await request.post("/api/v1/auth/login", { data: { email, password } })).status();
}

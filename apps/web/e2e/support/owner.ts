import { expect, type APIRequestContext, type Page } from "@playwright/test";

import { phnomPenhDate, Seed, type Restaurant } from "./seed";
import { signIn } from "./ui";

export const ownerPath = (restaurant: { id: string }, section = "", locale = "en") =>
  `/${locale}/owner/restaurants/${restaurant.id}${section}`;

export const OWNER_SECTIONS = [
  "",
  "/reservations",
  "/analytics",
  "/profile",
  "/hours",
  "/photos",
  "/menu",
  "/tables",
  "/booking",
  "/alerts",
];

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Name of a control that carries the thing it acts on as screen-reader text ("Delete: Table T1"). Browsers may put a
 * space before the hidden part.
 */
export const named = (label: string, name: string) => new RegExp(`^${literal(label)}\\s*: ${literal(name)}$`);

/** Signs the restaurant's owner in through the form and opens one of its pages. */
export async function openAsOwner(page: Page, restaurant: Restaurant, section = "", locale = "en") {
  const target = ownerPath(restaurant, section, locale);
  await signIn(page, restaurant.owner.email, target);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

/** Start times the public availability offers for a date. */
export async function offeredTimes(
  request: APIRequestContext,
  slug: string,
  date = phnomPenhDate(3),
  party = 2,
): Promise<string[]> {
  const response = await request.get(`/api/v1/restaurants/${slug}/availability?date=${date}&partySize=${party}`);
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as { slots: { time: string }[] };
  return body.slots.map((s) => s.time);
}

export async function adminDecision(
  request: APIRequestContext,
  restaurantId: string,
  decision: "approve" | "reject",
  reason?: string,
) {
  const admin = await new Seed(request).admin();
  const response = await request.post(`/api/v1/admin/restaurants/${restaurantId}/${decision}`, {
    headers: { Authorization: `Bearer ${admin.token}` },
    data: reason ? { reason } : undefined,
  });
  expect(response.ok(), await response.text()).toBe(true);
}

import { apiFetch } from "./client";
import type { Availability, Page, Reservation, RestaurantDetail } from "./types";

const restaurant = (slug: string) => `/api/v1/restaurants/${encodeURIComponent(slug)}`;
const mine = (id: string) => `/api/v1/me/reservations/${encodeURIComponent(id)}`;

export function getRestaurant(slug: string): Promise<RestaurantDetail> {
  return apiFetch(restaurant(slug), { auth: false });
}

export function getAvailability(slug: string, date: string, partySize: number): Promise<Availability> {
  const query = new URLSearchParams({ date, partySize: String(partySize) });
  return apiFetch(`${restaurant(slug)}/availability?${query}`, { auth: false, cache: "no-store" });
}

export function createReservation(
  slug: string,
  body: { startsAt: string; partySize: number; notes?: string },
  idempotencyKey: string,
): Promise<Reservation> {
  return apiFetch(`${restaurant(slug)}/reservations`, {
    method: "POST",
    json: body,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function listMyReservations(scope: "upcoming" | "past", page = 0, size = 10): Promise<Page<Reservation>> {
  return apiFetch(`/api/v1/me/reservations?${new URLSearchParams({ scope, page: String(page), size: String(size) })}`);
}

export function getMyReservation(id: string): Promise<Reservation> {
  return apiFetch(mine(id));
}

export function cancelMyReservation(id: string, reason: string): Promise<Reservation> {
  return apiFetch(`${mine(id)}/cancel`, { method: "POST", json: reason ? { reason } : {} });
}

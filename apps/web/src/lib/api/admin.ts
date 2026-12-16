/** Administrator calls (SPEC-006 §3). The API checks on every one that the caller is an active administrator. */
import type { Role } from "@/lib/auth/types";

import { apiFetch } from "./client";
import type { Cuisine, HoursException, Interval, OwnerImage, OwnerMenuSection, OwnerRestaurant, Page, Province, ReservationSource, ReservationStatus, RestaurantStatus } from "./types";

export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DELETED";

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  status: AccountStatus;
  createdAt: string;
}

export interface UserDetail extends UserSummary {
  phone: string | null;
  preferredLocale: "en" | "km";
  restaurants: { id: string; name: string; status: RestaurantStatus }[];
  upcomingReservations: number;
}

export interface ResetLink {
  resetToken: string;
  expiresAt: string;
}

export interface AdminRestaurantSummary {
  id: string;
  slug: string;
  name: string;
  status: RestaurantStatus;
  province: Province | null;
  createdAt: string;
  owners: { userId: string; displayName: string; email: string }[];
}

export interface AdminRestaurant {
  restaurant: OwnerRestaurant;
  approvedAt: string | null;
  owners: AdminRestaurantSummary["owners"];
}

export interface RestaurantContent {
  images: OwnerImage[];
  weeklyHours: Interval[];
  exceptions: HoursException[];
  menu: { sections: OwnerMenuSection[] };
}

export interface AdminReservation {
  id: string;
  reference: string;
  restaurant: { id: string; name: string; timeZone: string };
  startsAt: string;
  endsAt: string;
  localDate: string;
  localTime: string;
  partySize: number;
  status: ReservationStatus;
  guestName: string;
  cancelledBy: "CUSTOMER" | "RESTAURANT" | "ADMIN" | null;
  source: ReservationSource;
}

export interface Statistics {
  from: string | null;
  to: string | null;
  users: Record<Role | "total", number>;
  restaurants: Record<RestaurantStatus | "total", number>;
  reservations: Record<ReservationStatus | "total", number>;
}

export interface AuditEvent {
  id: string;
  occurredAt: string;
  actorUserId: string;
  actorRole: Role;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  targetName: string | null;
  restaurantId: string | null;
  restaurantName: string | null;
  details: Record<string, unknown>;
}

const ROOT = "/api/v1/admin";
const part = encodeURIComponent;

/** Leaves out empty values, so an unused filter is not sent. */
function query(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(name, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export const listUsers = (q: {
  q?: string;
  role?: Role | "";
  status?: AccountStatus | "";
  page?: number;
}): Promise<Page<UserSummary>> => apiFetch(`${ROOT}/users${query(q)}`);
export const getUser = (id: string): Promise<UserDetail> => apiFetch(`${ROOT}/users/${part(id)}`);
export const createAdmin = (email: string, displayName: string): Promise<ResetLink & { user: UserSummary }> =>
  apiFetch(`${ROOT}/users`, { method: "POST", json: { email, displayName } });
export const suspendUser = (id: string, reason: string): Promise<UserDetail> =>
  apiFetch(`${ROOT}/users/${part(id)}/suspend`, { method: "POST", json: { reason } });
export const reactivateUser = (id: string): Promise<UserDetail> =>
  apiFetch(`${ROOT}/users/${part(id)}/reactivate`, { method: "POST" });
/** Removes the person's data from the account and their reservations. It cannot be undone (FR-030). */
export const deleteUser = (id: string): Promise<void> =>
  apiFetch(`${ROOT}/users/${part(id)}/delete`, { method: "POST" });
export const issuePasswordLink = (id: string): Promise<ResetLink> =>
  apiFetch(`${ROOT}/users/${part(id)}/password-reset`, { method: "POST" });
/** Public: the token in the body is the credential. */
export const resetPassword = (token: string, password: string): Promise<void> =>
  apiFetch("/api/v1/auth/password-reset", { method: "POST", json: { token, password }, auth: false });

export const listAdminRestaurants = (q: {
  status?: RestaurantStatus | "";
  q?: string;
  page?: number;
  size?: number;
}): Promise<Page<AdminRestaurantSummary>> => apiFetch(`${ROOT}/restaurants${query(q)}`);
export const getAdminRestaurant = (id: string): Promise<AdminRestaurant> => apiFetch(`${ROOT}/restaurants/${part(id)}`);
export const getRestaurantContent = (id: string): Promise<RestaurantContent> =>
  apiFetch(`${ROOT}/restaurants/${part(id)}/content`);
export const moderate = (
  id: string,
  action: "approve" | "reject" | "suspend" | "reinstate",
  reason?: string,
): Promise<AdminRestaurant> =>
  apiFetch(`${ROOT}/restaurants/${part(id)}/${action}`, {
    method: "POST",
    json: action === "reject" || action === "suspend" ? { reason } : undefined,
  });

export const listAdminReservations = (q: {
  from?: string;
  to?: string;
  status?: ReservationStatus | "";
  restaurantId?: string;
  reference?: string;
  page?: number;
}): Promise<Page<AdminReservation>> => apiFetch(`${ROOT}/reservations${query(q)}`);
export const cancelByAdmin = (id: string, reason: string): Promise<AdminReservation> =>
  apiFetch(`${ROOT}/reservations/${part(id)}/cancel`, { method: "POST", json: { reason } });

export const getStatistics = (from?: string, to?: string): Promise<Statistics> =>
  apiFetch(`${ROOT}/statistics${query({ from, to })}`);

export const listAuditEvents = (q: {
  action?: string;
  restaurantId?: string;
  actorId?: string;
  from?: string;
  to?: string;
  page?: number;
}): Promise<Page<AuditEvent>> => apiFetch(`${ROOT}/audit-events${query({ ...q, size: 50 })}`);

export const listAdminCuisines = (): Promise<Cuisine[]> => apiFetch(`${ROOT}/cuisines`);
export const createCuisine = (nameEn: string, nameKm: string): Promise<Cuisine> =>
  apiFetch(`${ROOT}/cuisines`, { method: "POST", json: { nameEn, nameKm } });
export const renameCuisine = (id: string, nameEn: string, nameKm: string): Promise<Cuisine> =>
  apiFetch(`${ROOT}/cuisines/${part(id)}`, { method: "PATCH", json: { nameEn, nameKm } });
export const deleteCuisine = (id: string): Promise<void> =>
  apiFetch(`${ROOT}/cuisines/${part(id)}`, { method: "DELETE" });

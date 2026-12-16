/** Owner calls (SPEC-005 §3). The API checks on every one that the restaurant belongs to the signed-in owner. */
import { apiFetch } from "./client";
import type { Analytics, BookingSettings, Cuisine, DiningTable, HoursException, Interval, OwnerImage, OwnerMenuItem, OwnerMenuSection, OwnerReservation, OwnerRestaurant, OwnerRestaurantSummary, Page, ReservationStatus, RestaurantInput, TelegramLinkCode, TelegramSettings } from "./types";

const ROOT = "/api/v1/owner/restaurants";
const base = (id: string) => `${ROOT}/${encodeURIComponent(id)}`;
const part = encodeURIComponent;

export const listCuisines = (): Promise<Cuisine[]> => apiFetch("/api/v1/cuisines", { auth: false });

export const listRestaurants = (): Promise<OwnerRestaurantSummary[]> => apiFetch(ROOT);
export const createRestaurant = (body: RestaurantInput): Promise<OwnerRestaurant> =>
  apiFetch(ROOT, { method: "POST", json: body });
export const getOwnerRestaurant = (id: string): Promise<OwnerRestaurant> => apiFetch(base(id));
export const updateRestaurant = (id: string, body: RestaurantInput): Promise<OwnerRestaurant> =>
  apiFetch(base(id), { method: "PATCH", json: body });
export const submitRestaurant = (id: string): Promise<OwnerRestaurant> =>
  apiFetch(`${base(id)}/submit`, { method: "POST" });

export const getWeeklyHours = (id: string): Promise<{ weekly: Interval[] }> => apiFetch(`${base(id)}/hours`);
export const putWeeklyHours = (id: string, weekly: Interval[]): Promise<{ weekly: Interval[] }> =>
  apiFetch(`${base(id)}/hours`, { method: "PUT", json: { weekly } });
export const listExceptions = (id: string): Promise<HoursException[]> => apiFetch(`${base(id)}/hours/exceptions`);
export const putException = (
  id: string,
  date: string,
  body: { closed: boolean; intervals: { opens: string; closes: string }[]; note: string | null },
): Promise<HoursException> => apiFetch(`${base(id)}/hours/exceptions/${part(date)}`, { method: "PUT", json: body });
export const deleteException = (id: string, date: string): Promise<void> =>
  apiFetch(`${base(id)}/hours/exceptions/${part(date)}`, { method: "DELETE" });

export const listImages = (id: string): Promise<OwnerImage[]> => apiFetch(`${base(id)}/images`);
export function uploadImage(id: string, file: File, altText: string): Promise<OwnerImage> {
  const form = new FormData();
  form.append("file", file);
  form.append("altText", altText);
  return apiFetch(`${base(id)}/images`, { method: "POST", form });
}
export const updateImage = (id: string, imageId: string, altText: string): Promise<OwnerImage> =>
  apiFetch(`${base(id)}/images/${part(imageId)}`, { method: "PATCH", json: { altText } });
export const reorderImages = (id: string, ids: string[]): Promise<OwnerImage[]> =>
  apiFetch(`${base(id)}/images/order`, { method: "PUT", json: { ids } });
export const setCoverImage = (id: string, imageId: string): Promise<OwnerImage[]> =>
  apiFetch(`${base(id)}/images/${part(imageId)}/cover`, { method: "POST" });
export const deleteImage = (id: string, imageId: string): Promise<void> =>
  apiFetch(`${base(id)}/images/${part(imageId)}`, { method: "DELETE" });

export interface SectionInput {
  name?: string;
  description?: string | null;
  visible?: boolean;
}

export interface ItemInput extends SectionInput {
  price?: { amount: string; currency: "USD" };
  sectionId?: string;
}

const menu = (id: string) => `${base(id)}/menu`;
export const getOwnerMenu = (id: string): Promise<{ sections: OwnerMenuSection[] }> => apiFetch(menu(id));
export const createSection = (id: string, body: SectionInput): Promise<OwnerMenuSection> =>
  apiFetch(`${menu(id)}/sections`, { method: "POST", json: body });
export const updateSection = (id: string, sectionId: string, body: SectionInput): Promise<OwnerMenuSection> =>
  apiFetch(`${menu(id)}/sections/${part(sectionId)}`, { method: "PATCH", json: body });
export const deleteSection = (id: string, sectionId: string): Promise<void> =>
  apiFetch(`${menu(id)}/sections/${part(sectionId)}`, { method: "DELETE" });
export const reorderSections = (id: string, ids: string[]): Promise<unknown> =>
  apiFetch(`${menu(id)}/sections/order`, { method: "PUT", json: { ids } });
export const createItem = (id: string, sectionId: string, body: ItemInput): Promise<OwnerMenuItem> =>
  apiFetch(`${menu(id)}/sections/${part(sectionId)}/items`, { method: "POST", json: body });
export const updateItem = (id: string, itemId: string, body: ItemInput): Promise<OwnerMenuItem> =>
  apiFetch(`${menu(id)}/items/${part(itemId)}`, { method: "PATCH", json: body });
export const deleteItem = (id: string, itemId: string): Promise<void> =>
  apiFetch(`${menu(id)}/items/${part(itemId)}`, { method: "DELETE" });
export const reorderItems = (id: string, sectionId: string, ids: string[]): Promise<unknown> =>
  apiFetch(`${menu(id)}/sections/${part(sectionId)}/items/order`, { method: "PUT", json: { ids } });

export interface TableInput {
  label?: string;
  minCapacity?: number;
  capacity?: number;
  area?: string | null;
  active?: boolean;
}

export const listTables = (id: string): Promise<DiningTable[]> => apiFetch(`${base(id)}/tables`);
// A new table is always active: the API rejects `active` on create (unknown fields fail), so the type leaves it out.
export const createTable = (id: string, body: Omit<TableInput, "active">): Promise<DiningTable> =>
  apiFetch(`${base(id)}/tables`, { method: "POST", json: body });
export const updateTable = (id: string, tableId: string, body: TableInput): Promise<DiningTable> =>
  apiFetch(`${base(id)}/tables/${part(tableId)}`, { method: "PATCH", json: body });
export const deleteTable = (id: string, tableId: string): Promise<void> =>
  apiFetch(`${base(id)}/tables/${part(tableId)}`, { method: "DELETE" });

export const getBookingSettings = (id: string): Promise<BookingSettings> => apiFetch(`${base(id)}/booking-settings`);
export const putBookingSettings = (id: string, body: BookingSettings): Promise<BookingSettings> =>
  apiFetch(`${base(id)}/booking-settings`, { method: "PUT", json: body });

export interface ReservationQuery {
  from: string;
  to: string;
  status?: ReservationStatus;
  page?: number;
}

export function listRestaurantReservations(id: string, q: ReservationQuery): Promise<Page<OwnerReservation>> {
  const query = new URLSearchParams({ from: q.from, to: q.to, page: String(q.page ?? 0), size: "20" });
  if (q.status) query.set("status", q.status);
  return apiFetch(`${base(id)}/reservations?${query}`);
}

/** A phone or walk-in booking entered by the owner (FR-034, SPEC-010 §3). */
export interface OwnerBookingInput {
  source: "PHONE" | "WALK_IN";
  guestName: string;
  guestPhone?: string;
  startsAt: string;
  partySize: number;
  notes?: string;
  tableId?: string;
}

/** The same key for the same draft: a repeated click returns the first booking instead of making a second. */
export const createOwnerReservation = (
  id: string,
  body: OwnerBookingInput,
  idempotencyKey: string,
): Promise<OwnerReservation> =>
  apiFetch(`${base(id)}/reservations`, { method: "POST", json: body, headers: { "Idempotency-Key": idempotencyKey } });

const reservation = (id: string, reservationId: string) => `${base(id)}/reservations/${part(reservationId)}`;
export const cancelByRestaurant = (id: string, reservationId: string, reason: string): Promise<OwnerReservation> =>
  apiFetch(`${reservation(id, reservationId)}/cancel`, { method: "POST", json: { reason } });
export const completeReservation = (id: string, reservationId: string): Promise<OwnerReservation> =>
  apiFetch(`${reservation(id, reservationId)}/complete`, { method: "POST" });
export const markNoShow = (id: string, reservationId: string): Promise<OwnerReservation> =>
  apiFetch(`${reservation(id, reservationId)}/no-show`, { method: "POST" });

// Telegram booking alerts (FR-035, SPEC-011 §3).
export const getTelegram = (id: string): Promise<TelegramSettings> => apiFetch(`${base(id)}/telegram`);
export const createTelegramLinkCode = (id: string): Promise<TelegramLinkCode> =>
  apiFetch(`${base(id)}/telegram/link-codes`, { method: "POST" });
export const removeTelegramChat = (id: string, chatId: string): Promise<void> =>
  apiFetch(`${base(id)}/telegram/chats/${part(chatId)}`, { method: "DELETE" });

export const getAnalytics = (id: string, from: string, to: string): Promise<Analytics> =>
  apiFetch(`${base(id)}/analytics?${new URLSearchParams({ from, to })}`);

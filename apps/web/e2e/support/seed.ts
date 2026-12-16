import { existsSync } from "node:fs";
import path from "node:path";

import { expect, type APIRequestContext, type APIResponse } from "@playwright/test";

/**
 * Creates test data through the real API (TEST-PLAN §3). Every run adds its own uniquely named rows, so tests never
 * depend on what is already in the local database. The bootstrap admin comes from the git-ignored `.env`.
 */

export const PASSWORD = "correct horse battery";

const envFile = path.resolve(__dirname, "../../../../.env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** 1×1 PNG, enough for an image upload. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

export interface Account {
  id: string;
  email: string;
  displayName: string;
  token: string;
}

export interface RestaurantOptions {
  name: string;
  cuisineId: string;
  province?: string;
  priceLevel?: number;
  description?: string;
  website?: string;
  /** Latitude and longitude of the address (FR-033). */
  coordinates?: { latitude: number; longitude: number };
  /** Seats of each table; none means the restaurant cannot be booked. */
  tables?: number[];
  cutoffMinutes?: number;
  hours?: { day: number; opens: string; closes: string }[];
  image?: string;
  menu?: { section: string; items: { name: string; price: string }[] };
  exception?: { date: string; note: string };
  /** False leaves it waiting for review. */
  approve?: boolean;
}

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  owner: Account;
}

export const DAILY = [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, opens: "10:00", closes: "22:00" }));

/** A short unique word of letters only, safe in names and searches. */
export function token(): string {
  const letters = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => String.fromCharCode(97 + (b % 26)));
  return `zq${letters.join("")}`;
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${token()}@example.com`;
}

/** The restaurant's calendar date `days` from today, as `YYYY-MM-DD`. */
export function phnomPenhDate(days = 0, now = new Date()): string {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(now);
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** The instant of a Phnom Penh wall time (UTC+7 all year). */
export const phnomPenhInstant = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`).toISOString();

async function json<T>(response: APIResponse): Promise<T> {
  expect(response.ok(), `${response.url()} → ${response.status()} ${await response.text()}`).toBe(true);
  return (response.status() === 204 ? undefined : await response.json()) as T;
}

const bearer = (account: { token: string }) => ({ Authorization: `Bearer ${account.token}` });

let adminToken: Promise<string> | undefined;

export class Seed {
  constructor(private readonly request: APIRequestContext) {}

  async user(accountType: "CUSTOMER" | "RESTAURANT_OWNER" = "CUSTOMER"): Promise<Account> {
    const email = uniqueEmail(accountType === "CUSTOMER" ? "customer" : "owner");
    const displayName = "Dara Sok";
    const body = await json<{ accessToken: string; user: { id: string } }>(
      await this.request.post("/api/v1/auth/register", {
        data: { accountType, email, password: PASSWORD, displayName },
      }),
    );
    return { id: body.user.id, email, displayName, token: body.accessToken };
  }

  async admin(): Promise<{ token: string }> {
    const email = process.env.E2E_ADMIN_EMAIL ?? process.env.APP_BOOTSTRAP_ADMIN_EMAIL;
    const password = process.env.E2E_ADMIN_PASSWORD ?? process.env.APP_BOOTSTRAP_ADMIN_PASSWORD;
    if (!email || !password) {
      throw new Error("Set APP_BOOTSTRAP_ADMIN_EMAIL and APP_BOOTSTRAP_ADMIN_PASSWORD in .env (see README)");
    }
    adminToken ??= this.request
      .post("/api/v1/auth/login", { data: { email, password } })
      .then((response) => json<{ accessToken: string }>(response))
      .then((body) => body.accessToken);
    return { token: await adminToken };
  }

  /** The API signs in the admin with the account's role; tests that need the admin in the browser use these. */
  adminCredentials() {
    return {
      email: (process.env.E2E_ADMIN_EMAIL ?? process.env.APP_BOOTSTRAP_ADMIN_EMAIL)!,
      password: (process.env.E2E_ADMIN_PASSWORD ?? process.env.APP_BOOTSTRAP_ADMIN_PASSWORD)!,
    };
  }

  async cuisine(nameEn: string): Promise<{ id: string; slug: string; nameEn: string }> {
    return json(
      await this.request.post("/api/v1/admin/cuisines", {
        headers: bearer(await this.admin()),
        data: { nameEn, nameKm: `ម្ហូប ${nameEn}` },
      }),
    );
  }

  async restaurant(options: RestaurantOptions): Promise<Restaurant> {
    const owner = await this.user("RESTAURANT_OWNER");
    const headers = bearer(owner);
    const { id, slug } = await json<{ id: string; slug: string }>(
      await this.request.post("/api/v1/owner/restaurants", {
        headers,
        data: {
          name: options.name,
          description: options.description ?? `Fresh food at ${options.name}`,
          phone: "+85512345678",
          priceLevel: options.priceLevel ?? 2,
          address: {
            line: "12 Street 240",
            locality: "Daun Penh",
            province: options.province ?? "KH-12",
            ...options.coordinates,
          },
          cuisineIds: [options.cuisineId],
          ...(options.website ? { website: options.website } : {}),
        },
      }),
    );
    const base = `/api/v1/owner/restaurants/${id}`;
    await json(await this.request.put(`${base}/hours`, { headers, data: { weekly: options.hours ?? DAILY } }));
    if (options.exception) {
      await json(
        await this.request.put(`${base}/hours/exceptions/${options.exception.date}`, {
          headers,
          data: { closed: true, intervals: [], note: options.exception.note },
        }),
      );
    }
    if (options.image) {
      await json(
        await this.request.post(`${base}/images`, {
          headers,
          multipart: {
            file: { name: "photo.png", mimeType: "image/png", buffer: PNG },
            altText: options.image,
          },
        }),
      );
    }
    if (options.menu) {
      const section = await json<{ id: string }>(
        await this.request.post(`${base}/menu/sections`, { headers, data: { name: options.menu.section } }),
      );
      for (const item of options.menu.items) {
        await json(
          await this.request.post(`${base}/menu/sections/${section.id}/items`, {
            headers,
            data: { name: item.name, price: { amount: item.price, currency: "USD" } },
          }),
        );
      }
    }
    await json(await this.request.post(`${base}/submit`, { headers }));
    if (options.approve !== false) {
      await json(
        await this.request.post(`/api/v1/admin/restaurants/${id}/approve`, { headers: bearer(await this.admin()) }),
      );
      for (const [index, capacity] of (options.tables ?? []).entries()) {
        await json(
          await this.request.post(`${base}/tables`, {
            headers,
            data: { label: `T${index + 1}`, minCapacity: 1, capacity },
          }),
        );
      }
      await json(
        await this.request.put(`${base}/booking-settings`, {
          headers,
          data: {
            slotIntervalMinutes: 30,
            durationMinutes: 90,
            bufferMinutes: 0,
            horizonDays: 60,
            minLeadMinutes: 0,
            partySizeMin: 1,
            partySizeMax: 8,
            customerCancelCutoffMinutes: options.cutoffMinutes ?? 120,
          },
        }),
      );
    }
    return { id, slug, name: options.name, owner };
  }

  /** A bookable restaurant with its own cuisine. */
  async bookable(overrides: Partial<RestaurantOptions> = {}): Promise<Restaurant> {
    const word = token();
    const cuisine = await this.cuisine(`Cuisine ${word}`);
    return this.restaurant({ name: `Bistro ${word}`, cuisineId: cuisine.id, tables: [4], ...overrides });
  }

  async reservation(
    customer: Account,
    restaurant: Restaurant,
    date: string,
    time: string,
    partySize = 2,
  ): Promise<{ id: string; reference: string }> {
    return json(
      await this.request.post(`/api/v1/restaurants/${restaurant.slug}/reservations`, {
        headers: { ...bearer(customer), "Idempotency-Key": token() },
        data: { startsAt: phnomPenhInstant(date, time), partySize },
      }),
    );
  }

  async cancel(customer: Account, reservationId: string): Promise<void> {
    await json(
      await this.request.post(`/api/v1/me/reservations/${reservationId}/cancel`, {
        headers: bearer(customer),
        data: {},
      }),
    );
  }
}

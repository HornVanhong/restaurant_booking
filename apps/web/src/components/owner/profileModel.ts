/** Editing model of the restaurant profile (FR-007). Limits mirror the API's `RestaurantProfileEditor`. */
import type { AddressInput, OwnerRestaurant, RestaurantInput } from "@/lib/api/types";
import { compact, type FieldErrors } from "@/lib/auth/validation";

export const DEFAULT_TIME_ZONE = "Asia/Phnom_Penh";
export const MAX_CUISINES = 5;

export interface ProfileDraft {
  name: string;
  description: string;
  phone: string;
  website: string;
  priceLevel: string;
  timeZone: string;
  line: string;
  locality: string;
  province: string;
  latitude: string;
  longitude: string;
  cuisineIds: string[];
}

export function toProfileDraft(r: OwnerRestaurant | null): ProfileDraft {
  return {
    name: r?.name ?? "",
    description: r?.description ?? "",
    phone: r?.phone ?? "",
    website: r?.website ?? "",
    priceLevel: r?.priceLevel ? String(r.priceLevel) : "",
    timeZone: r?.timeZone ?? DEFAULT_TIME_ZONE,
    line: r?.address.line ?? "",
    locality: r?.address.locality ?? "",
    province: r?.address.province?.code ?? "",
    latitude: r?.address.latitude == null ? "" : String(r.address.latitude),
    longitude: r?.address.longitude == null ? "" : String(r.address.longitude),
    cuisineIds: (r?.cuisines.map((c) => c.id) ?? []).slice().sort(),
  };
}

const ADDRESS_FIELDS = ["line", "locality", "province", "latitude", "longitude"] as const;
const hasAddress = (d: ProfileDraft) => ADDRESS_FIELDS.some((f) => d[f].trim());

function coordinate(value: string, limit: number): boolean {
  return /^-?\d{1,3}(\.\d{1,6})?$/.test(value) && Math.abs(Number(value)) <= limit;
}

function webUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return value.length <= 200 && (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const size = (value: string) => [...value.trim()].length;

/** Errors by API field name, so client and server errors land on the same input. */
export function profileErrors(d: ProfileDraft): FieldErrors {
  const phone = d.phone.trim();
  const website = d.website.trim();
  const lat = d.latitude.trim();
  const lng = d.longitude.trim();
  const address = hasAddress(d);
  return compact({
    name: size(d.name) < 2 || size(d.name) > 120 ? "owner.fieldError.name" : undefined,
    description: size(d.description) > 2000 ? "owner.fieldError.description" : undefined,
    phone: phone && !/^\+?[0-9]{8,19}$/.test(phone) ? "owner.fieldError.phone" : undefined,
    website: website && !webUrl(website) ? "owner.fieldError.website" : undefined,
    "address.line": address && (!d.line.trim() || size(d.line) > 200) ? "owner.fieldError.addressLine" : undefined,
    "address.locality": size(d.locality) > 100 ? "owner.fieldError.locality" : undefined,
    "address.province": address && !d.province ? "owner.fieldError.province" : undefined,
    "address.latitude":
      (lat === "") !== (lng === "") || (lat && !coordinate(lat, 90)) ? "owner.fieldError.coordinates" : undefined,
    "address.longitude": lng && !coordinate(lng, 180) ? "owner.fieldError.coordinates" : undefined,
    cuisineIds: d.cuisineIds.length > MAX_CUISINES ? "owner.fieldError.cuisines" : undefined,
  });
}

const orNull = (value: string) => value.trim() || null;

function toAddress(d: ProfileDraft): AddressInput | null {
  if (!hasAddress(d)) return null;
  return {
    line: d.line.trim(),
    locality: orNull(d.locality),
    province: d.province,
    latitude: d.latitude.trim() ? Number(d.latitude) : null,
    longitude: d.longitude.trim() ? Number(d.longitude) : null,
  };
}

function toBody(d: ProfileDraft): Required<RestaurantInput> {
  return {
    name: d.name.trim(),
    description: orNull(d.description),
    phone: orNull(d.phone),
    website: orNull(d.website),
    priceLevel: d.priceLevel ? Number(d.priceLevel) : null,
    timeZone: d.timeZone,
    address: toAddress(d),
    cuisineIds: d.cuisineIds.slice().sort(),
  };
}

/** A new restaurant: empty fields are left out. */
export function toCreateBody(d: ProfileDraft): RestaurantInput {
  return Object.fromEntries(Object.entries(toBody(d)).filter(([, v]) => v !== null));
}

/** Only what differs from the saved profile; a cleared optional field becomes `null` (SPEC-005 §2.3). */
export function toPatch(saved: ProfileDraft, edited: ProfileDraft): RestaurantInput {
  const before = toBody(saved);
  return Object.fromEntries(
    Object.entries(toBody(edited)).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof RestaurantInput]),
    ),
  );
}

/** IANA zones for the select, always including the default and the saved one. */
export function timeZones(current: string): string[] {
  return [...new Set([...Intl.supportedValuesOf("timeZone"), DEFAULT_TIME_ZONE, current])].sort();
}

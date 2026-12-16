import type { MessageKey } from "@/lib/i18n/translate";

import { ApiError } from "./errors";

const BY_CODE: Record<string, MessageKey> = {
  INVALID_CREDENTIALS: "errors.INVALID_CREDENTIALS",
  EMAIL_ALREADY_REGISTERED: "errors.EMAIL_ALREADY_REGISTERED",
  ACCOUNT_SUSPENDED: "errors.ACCOUNT_SUSPENDED",
  SLOT_UNAVAILABLE: "errors.SLOT_UNAVAILABLE",
  SLOT_NOT_OFFERED: "errors.SLOT_UNAVAILABLE",
  OVERLAPPING_RESERVATION: "errors.OVERLAPPING_RESERVATION",
  RESERVATION_LIMIT_REACHED: "errors.RESERVATION_LIMIT_REACHED",
  CANCELLATION_WINDOW_PASSED: "errors.CANCELLATION_WINDOW_PASSED",
  INVALID_STATUS_TRANSITION: "errors.INVALID_STATUS_TRANSITION",
  IDEMPOTENCY_KEY_REUSED: "errors.IDEMPOTENCY_KEY_REUSED",
  VALIDATION_FAILED: "validation.form",
  NETWORK_ERROR: "errors.generic",
  RATE_LIMITED: "errors.rateLimited",
  FORBIDDEN: "errors.forbidden",
  SLUG_TAKEN: "errors.SLUG_TAKEN",
  TIME_ZONE_LOCKED: "errors.TIME_ZONE_LOCKED",
  RESTAURANT_NOT_PUBLISHED: "errors.RESTAURANT_NOT_PUBLISHED",
  TELEGRAM_DISABLED: "errors.TELEGRAM_DISABLED",
  TELEGRAM_CHAT_LIMIT: "errors.TELEGRAM_CHAT_LIMIT",
  CONCURRENT_MODIFICATION: "errors.CONCURRENT_MODIFICATION",
  PROFILE_INCOMPLETE: "errors.PROFILE_INCOMPLETE",
  IMAGE_LIMIT_REACHED: "errors.IMAGE_LIMIT_REACHED",
  UNSUPPORTED_MEDIA_TYPE: "errors.UNSUPPORTED_MEDIA_TYPE",
  PAYLOAD_TOO_LARGE: "errors.PAYLOAD_TOO_LARGE",
  MENU_LIMIT_REACHED: "errors.MENU_LIMIT_REACHED",
  TABLE_LABEL_TAKEN: "errors.TABLE_LABEL_TAKEN",
  TABLE_IN_USE: "errors.TABLE_IN_USE",
  TABLE_LIMIT_REACHED: "errors.TABLE_LIMIT_REACHED",
  NOT_FOUND: "errors.notFound",
  RESET_LINK_INVALID: "errors.RESET_LINK_INVALID",
  CUISINE_NAME_TAKEN: "errors.CUISINE_NAME_TAKEN",
  CUISINE_IN_USE: "errors.CUISINE_IN_USE",
};

/** The API's English text is never shown: every failure maps to a catalog message (SPEC-004 §3.3). */
export function errorMessageKey(err: unknown): MessageKey {
  if (!(err instanceof ApiError)) return "errors.generic";
  if (Object.hasOwn(BY_CODE, err.code)) return BY_CODE[err.code];
  if (err.status === 403) return "errors.forbidden";
  if (err.status === 404) return "errors.notFound";
  if (err.status === 429) return "errors.rateLimited";
  return "errors.generic";
}

const FIELDS = new Set([
  "email",
  "password",
  "displayName",
  "phone",
  "preferredLocale",
  "notes",
  "reason",
  "date",
  "partySize",
  "startsAt",
]);

/** Localized per-field messages for the API's field errors; unknown fields fall back to the form message. */
export function fieldErrorKeys(err: unknown): Record<string, MessageKey> {
  if (!(err instanceof ApiError)) return {};
  return Object.fromEntries(
    err.fieldErrors
      .filter((e) => FIELDS.has(e.field))
      .map((e) => [e.field, `errors.field.${e.field}` as MessageKey]),
  );
}

/** API field name (without list index) → message, for the owner forms (SPEC-005 §2.10). */
const OWNER_FIELDS: Record<string, MessageKey> = {
  name: "owner.fieldError.name",
  description: "owner.fieldError.description",
  phone: "owner.fieldError.phone",
  website: "owner.fieldError.website",
  priceLevel: "owner.fieldError.priceLevel",
  timeZone: "owner.fieldError.timeZone",
  "address.line": "owner.fieldError.addressLine",
  "address.locality": "owner.fieldError.locality",
  "address.province": "owner.fieldError.province",
  "address.latitude": "owner.fieldError.coordinates",
  "address.longitude": "owner.fieldError.coordinates",
  cuisineIds: "owner.fieldError.cuisines",
  altText: "owner.photos.altRequired",
  file: "owner.photos.type",
  label: "owner.tables.labelError",
  capacity: "owner.tables.capacityError",
  minCapacity: "owner.tables.minError",
  area: "owner.tables.areaError",
  "price.amount": "owner.menu.priceError",
  "price.currency": "owner.menu.priceError",
  sectionId: "owner.fieldError.section",
  reason: "owner.reservations.reasonRequired",
  date: "owner.hours.dateRange",
  note: "owner.fieldError.note",
  weekly: "owner.fieldError.hours",
  intervals: "owner.fieldError.hours",
};

export function ownerFieldErrors(err: unknown): Record<string, MessageKey> {
  if (!(err instanceof ApiError)) return {};
  return Object.fromEntries(
    err.fieldErrors.map((e) => [e.field, OWNER_FIELDS[e.field.replace(/\[\d+\].*$/, "")] ?? "owner.fieldError.generic"]),
  );
}

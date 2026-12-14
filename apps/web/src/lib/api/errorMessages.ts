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
  NOT_FOUND: "errors.notFound",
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

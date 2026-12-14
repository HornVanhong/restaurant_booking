import { errorMessageKey, fieldErrorKeys } from "@/lib/api/errorMessages";
import type { MessageKey } from "@/lib/i18n/translate";

/** Field name → catalog key; the form translates when it renders, so a language switch updates the messages. */
export type FieldErrors = Record<string, MessageKey>;

// Mirrors the API rules (SPEC-001 §2.2, §2.3) so most mistakes are caught before a request.
const EMAIL_SHAPE = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/;
const PHONE_SHAPE = /^\+?[0-9]{8,19}$/;

export function emailError(value: string): MessageKey | undefined {
  if (!value.trim()) return "validation.emailRequired";
  if (!EMAIL_SHAPE.test(value.trim())) return "validation.emailInvalid";
  return undefined;
}

export function passwordError(value: string): MessageKey | undefined {
  const chars = [...value].length;
  const bytes = new TextEncoder().encode(value).length;
  if (chars < 10 || bytes > 72 || !value.trim()) return "validation.passwordLength";
  return undefined;
}

export function phoneError(value: string): MessageKey | undefined {
  if (value.trim() && !PHONE_SHAPE.test(value.trim())) return "validation.phone";
  return undefined;
}

export function compact(errors: Record<string, MessageKey | undefined>): FieldErrors {
  return Object.fromEntries(Object.entries(errors).filter((e): e is [string, MessageKey] => Boolean(e[1])));
}

/** Splits an API failure into per-field messages and a form-level message. */
export function fromApiError(err: unknown): { fields: FieldErrors; form: MessageKey } {
  return { fields: fieldErrorKeys(err), form: errorMessageKey(err) };
}

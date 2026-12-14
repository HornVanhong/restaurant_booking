import { ApiError } from "@/lib/api/errors";

export type FieldErrors = Record<string, string>;

// Mirrors the API rules (SPEC-001 §2.2, §2.3) so most mistakes are caught before a request.
const EMAIL_SHAPE = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/;
const PHONE_SHAPE = /^\+?[0-9]{8,19}$/;

export function emailError(value: string): string | undefined {
  if (!value.trim()) return "Enter your email address.";
  if (!EMAIL_SHAPE.test(value.trim())) return "Enter a valid email address, like name@example.com.";
  return undefined;
}

export function passwordError(value: string): string | undefined {
  const chars = [...value].length;
  const bytes = new TextEncoder().encode(value).length;
  if (chars < 10 || bytes > 72 || !value.trim()) return "Use 10 to 72 characters.";
  return undefined;
}

export function phoneError(value: string): string | undefined {
  if (value.trim() && !PHONE_SHAPE.test(value.trim())) return "Use 8 to 20 digits, for example +85512345678.";
  return undefined;
}

export function compact(errors: Record<string, string | undefined>): FieldErrors {
  return Object.fromEntries(Object.entries(errors).filter((e): e is [string, string] => Boolean(e[1])));
}

/** Splits an API failure into per-field messages and a form-level message. */
export function fromApiError(err: unknown): { fields: FieldErrors; form: string | null } {
  if (!(err instanceof ApiError)) return { fields: {}, form: "Something went wrong. Please try again." };
  const fields = Object.fromEntries(err.fieldErrors.map((e) => [e.field, e.message]));
  return { fields, form: err.fieldErrors.length ? "Please correct the highlighted fields." : err.message };
}

import type { Locale } from "./config";

/**
 * Chromium browsers ship no Khmer date or number data and silently fall back to English, so Khmer text is built here
 * from the CLDR names. This also makes the server and the browser render the same strings. Digits are Latin in both
 * languages (SPEC-004 §9.1 #3).
 */
const TAG = "en-GB-u-nu-latn";
const KM_MONTHS = [
  "មករា",
  "កុម្ភៈ",
  "មីនា",
  "មេសា",
  "ឧសភា",
  "មិថុនា",
  "កក្កដា",
  "សីហា",
  "កញ្ញា",
  "តុលា",
  "វិច្ឆិកា",
  "ធ្នូ",
];
/** Monday first. */
const KM_WEEKDAYS = ["ចន្ទ", "អង្គារ", "ពុធ", "ព្រហស្បតិ៍", "សុក្រ", "សៅរ៍", "អាទិត្យ"];

const asUtcDate = (localDate: string) => new Date(`${localDate}T00:00:00Z`);

/** A `YYYY-MM-DD` calendar date in words. Read in UTC so the day never shifts. */
export function formatDate(localDate: string, locale: Locale): string {
  const date = asUtcDate(localDate);
  if (locale === "km") {
    const weekday = KM_WEEKDAYS[(date.getUTCDay() + 6) % 7];
    return `${weekday} ${date.getUTCDate()} ${KM_MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }
  return new Intl.DateTimeFormat(TAG, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** A compact `YYYY-MM-DD` date for table cells, for example "10 Jan 2027" or "10 មករា 2027". */
export function formatDateShort(localDate: string, locale: Locale): string {
  const date = asUtcDate(localDate);
  if (locale === "km") return `${date.getUTCDate()} ${KM_MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  return new Intl.DateTimeFormat(TAG, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

/** A short month name for calendar tiles. Khmer comes from the CLDR names above, since Chromium has no Khmer data. */
export function formatMonthShort(localDate: string, locale: Locale): string {
  const date = asUtcDate(localDate);
  if (locale === "km") return KM_MONTHS[date.getUTCMonth()];
  return new Intl.DateTimeFormat(TAG, { month: "short", timeZone: "UTC" }).format(date);
}

/** Wall-clock time of an instant in the restaurant's zone (never the browser's, §9.1 #9). Same in both languages. */
export function formatTime(instant: string, zone: string): string {
  return new Intl.DateTimeFormat(TAG, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: zone,
  }).format(new Date(instant));
}

export function formatDateTime(instant: string, zone: string, locale: Locale): string {
  return `${formatDate(localDateIn(instant, zone), locale)}, ${formatTime(instant, zone)}`;
}

/** For example "GMT+7", in both languages. */
export function zoneLabel(zone: string, at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat(TAG, { timeZone: zone, timeZoneName: "short" }).formatToParts(at);
  return parts.find((p) => p.type === "timeZoneName")?.value ?? zone;
}

/** Exact decimal strings in, exact formatting out: no floating-point parsing (NFR-010). */
export function formatMoney(money: { amount: string; currency: string }, locale: Locale): string {
  const format = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: money.currency,
    currencyDisplay: "narrowSymbol",
  });
  const amount = money.amount as `${number}`;
  if (locale !== "km") return format.format(amount);
  // Khmer writes the symbol after the number.
  const parts = format.formatToParts(amount);
  const number = parts.filter((p) => p.type !== "currency" && p.type !== "literal").map((p) => p.value);
  return `${number.join("")}${parts.find((p) => p.type === "currency")?.value ?? ""}`;
}

/** 1 = Monday … 7 = Sunday (SPEC-002 §2.2). 2024-01-01 was a Monday. */
export function weekdayName(isoDay: number, locale: Locale): string {
  if (locale === "km") return KM_WEEKDAYS[isoDay - 1];
  return new Intl.DateTimeFormat(TAG, { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2024, 0, isoDay)),
  );
}

/** The calendar date of an instant in a zone, as `YYYY-MM-DD`. */
export function localDateIn(instant: string | Date, zone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA-u-nu-latn", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayIn(zone: string, now: Date = new Date()): string {
  return localDateIn(now, zone);
}

/** The local wall-clock time (`HH:mm`) of an instant in a zone. */
export function localTimeIn(instant: string | Date, zone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB-u-nu-latn", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("hour")}:${get("minute")}`;
}

/** Offset of `zone` from UTC at an instant, in milliseconds. */
function offsetAt(epoch: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA-u-nu-latn", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(epoch));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const wall = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return wall - Math.floor(epoch / 1000) * 1000;
}

/**
 * The instant (ISO, UTC) of a local date and `HH:mm` time in a zone, such as a restaurant's (NFR-003). In a
 * daylight-saving overlap the earlier offset wins; a time inside a gap moves forward by the gap.
 */
export function instantAt(localDate: string, localTime: string, zone: string): string {
  const [y, m, d] = localDate.split("-").map(Number);
  const [h, min] = localTime.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  const HOURS_12 = 12 * 3_600_000;
  const before = offsetAt(wall - HOURS_12, zone);
  const after = offsetAt(wall + HOURS_12, zone);
  // Each offset in force around that day gives a candidate; keep those that show the asked wall time.
  const fits = [wall - before, wall - after].filter((t) => t + offsetAt(t, zone) === wall);
  return new Date(fits.length ? Math.min(...fits) : wall - before).toISOString();
}

export function addDays(localDate: string, days: number): string {
  const date = asUtcDate(localDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** A `YYYY-MM` month in words. */
export function formatMonth(month: string, locale: Locale): string {
  const date = asUtcDate(`${month}-01`);
  if (locale === "km") return `${KM_MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  return new Intl.DateTimeFormat(TAG, { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

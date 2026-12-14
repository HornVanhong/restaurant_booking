import type { AnalyticsDay } from "@/lib/api/types";
import { addDays } from "@/lib/i18n/format";

export const MAX_RANGE_DAYS = 366;
/** Longer ranges are drawn per month (SPEC-005 §2.9). */
export const MAX_DAILY_BARS = 62;

export type Bucket = Omit<AnalyticsDay, "date"> & { key: string };

/** One row per day, or per `YYYY-MM` month for long ranges. */
export function buckets(days: AnalyticsDay[]): { unit: "day" | "month"; rows: Bucket[] } {
  const unit = days.length > MAX_DAILY_BARS ? "month" : "day";
  const rows = new Map<string, Bucket>();
  for (const { date, ...counts } of days) {
    const key = unit === "month" ? date.slice(0, 7) : date;
    const row = rows.get(key);
    if (!row) {
      rows.set(key, { key, ...counts });
      continue;
    }
    row.confirmed += counts.confirmed;
    row.completed += counts.completed;
    row.cancelled += counts.cancelled;
    row.noShow += counts.noShow;
    row.covers += counts.covers;
  }
  return { unit, rows: [...rows.values()] };
}

/** Both ends given, in order, and at most `maxDays` days counting both. */
export function validRange(from: string, to: string, maxDays: number): boolean {
  return Boolean(from && to) && from <= to && to <= addDays(from, maxDays - 1);
}

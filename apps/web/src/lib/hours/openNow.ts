import type { RestaurantDetail } from "@/lib/api/types";
import { addDays, todayIn } from "@/lib/i18n/format";

type Hours = RestaurantDetail["openingHours"];
type Span = { opens: string; closes: string };

/** ISO weekday (Monday 1 … Sunday 7) of a `YYYY-MM-DD` date. */
function isoDay(localDate: string): number {
  return new Date(`${localDate}T00:00:00Z`).getUTCDay() || 7;
}

/** A date's intervals: its exception if it has one, otherwise the weekly hours for that weekday. */
function spansOn(hours: Hours, localDate: string): Span[] {
  const exception = hours.exceptions.find((e) => e.date === localDate);
  if (exception) return exception.closed ? [] : exception.intervals;
  const day = isoDay(localDate);
  return hours.weekly.filter((i) => i.day === day);
}

/**
 * Whether the restaurant is open at `now`, in its own time zone (AGENTS.md time handling). An interval that closes at or
 * before it opens runs past midnight (SPEC-002 §2.2), so yesterday's late interval can still be open.
 */
export function isOpenNow(hours: Hours, zone: string, now: Date = new Date()): boolean {
  const today = todayIn(zone, now);
  const time = new Intl.DateTimeFormat("en-GB-u-nu-latn", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  const overnight = (s: Span) => s.closes <= s.opens;
  const openToday = spansOn(hours, today).some((s) => s.opens <= time && (overnight(s) || time < s.closes));
  const openFromYesterday = spansOn(hours, addDays(today, -1)).some((s) => overnight(s) && time < s.closes);
  return openToday || openFromYesterday;
}

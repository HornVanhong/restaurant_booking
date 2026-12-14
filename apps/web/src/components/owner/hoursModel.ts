/** Editing model of opening hours (FR-008, D-011). The checks mirror the API's `OpeningHoursRules`. */
import type { Interval } from "@/lib/api/types";

export interface Range {
  opens: string;
  closes: string;
}

/** Index 0 is Monday (API day 1). */
export type Week = Range[][];

export type RangeProblem = "missing" | "equal" | "overlap";

export const MAX_RANGES_PER_DAY = 3;
const DAY = 24 * 60;
const WEEK = 7 * DAY;

export function toWeek(intervals: Interval[]): Week {
  return Array.from({ length: 7 }, (_, i) =>
    intervals.filter((x) => x.day === i + 1).map(({ opens, closes }) => ({ opens, closes })),
  );
}

/** Day order, then the order on screen: the API's `weekly[n]` errors index into this list. */
export function toIntervals(week: Week): Interval[] {
  return week.flatMap((ranges, i) => ranges.map(({ opens, closes }) => ({ day: i + 1, opens, closes })));
}

/** A closing time before the opening time ends on the next day. */
export const isOvernight = (r: Range) => Boolean(r.opens && r.closes && r.closes < r.opens);

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const length = (r: Range) => (minutes(r.closes) - minutes(r.opens) + DAY) % DAY;

function baseProblem(r: Range): RangeProblem | undefined {
  if (!r.opens || !r.closes) return "missing";
  return r.opens === r.closes ? "equal" : undefined;
}

/** Marks every interval of `[start, end)` segments that intersects another one. */
function overlapping(segments: { start: number; end: number; key: string }[]): Set<string> {
  const found = new Set<string>();
  for (const a of segments) {
    for (const b of segments) {
      if (a.key !== b.key && a.start < b.end && b.start < a.end) found.add(a.key);
    }
  }
  return found;
}

/** Problems of a week, keyed `day-index` (both zero-based). Overnight ranges reach into the next day. */
export function weekProblems(week: Week): Map<string, RangeProblem> {
  const problems = new Map<string, RangeProblem>();
  const segments: { start: number; end: number; key: string }[] = [];
  week.forEach((ranges, day) =>
    ranges.forEach((range, i) => {
      const key = `${day}-${i}`;
      const problem = baseProblem(range);
      if (problem) {
        problems.set(key, problem);
        return;
      }
      const start = day * DAY + minutes(range.opens);
      const end = start + length(range);
      segments.push({ start, end: Math.min(end, WEEK), key });
      if (end > WEEK) segments.push({ start: 0, end: end - WEEK, key });
    }),
  );
  overlapping(segments).forEach((key) => problems.set(key, "overlap"));
  return problems;
}

/** Problems of the ranges of one date exception, by index. */
export function dayProblems(ranges: Range[]): (RangeProblem | undefined)[] {
  const segments = ranges.flatMap((r, i) =>
    baseProblem(r) ? [] : [{ start: minutes(r.opens), end: minutes(r.opens) + length(r), key: String(i) }],
  );
  const overlaps = overlapping(segments);
  return ranges.map((r, i) => baseProblem(r) ?? (overlaps.has(String(i)) ? "overlap" : undefined));
}

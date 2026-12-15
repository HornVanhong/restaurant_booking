import { describe, expect, it } from "vitest";

import { isOpenNow } from "./openNow";

const ZONE = "Asia/Phnom_Penh"; // UTC+7, no daylight saving
// 2026-12-16 is a Wednesday (ISO day 3). 05:00 UTC is 12:00 in Phnom Penh.
const at = (utc: string) => new Date(`2026-12-16T${utc}:00Z`);
const lunchAndDinner = {
  weekly: [3, 4].flatMap((day) => [
    { day, opens: "11:00", closes: "14:00" },
    { day, opens: "17:00", closes: "22:00" },
  ]),
  exceptions: [],
};

describe("isOpenNow (CHORE-024)", () => {
  it("uses the restaurant's time zone, not the server's", () => {
    expect(isOpenNow(lunchAndDinner, ZONE, at("05:00"))).toBe(true); // 12:00 local
    expect(isOpenNow(lunchAndDinner, ZONE, at("08:00"))).toBe(false); // 15:00 local
  });

  it("treats the closing minute as closed", () => {
    expect(isOpenNow(lunchAndDinner, ZONE, at("06:59"))).toBe(true); // 13:59
    expect(isOpenNow(lunchAndDinner, ZONE, at("07:00"))).toBe(false); // 14:00
  });

  it("keeps a late interval open after midnight", () => {
    const late = { weekly: [{ day: 3, opens: "20:00", closes: "02:00" }], exceptions: [] };
    expect(isOpenNow(late, ZONE, at("17:30"))).toBe(true); // Thursday 00:30 local
    expect(isOpenNow(late, ZONE, at("19:30"))).toBe(false); // Thursday 02:30 local
  });

  it("follows a closed day exception", () => {
    const closed = { ...lunchAndDinner, exceptions: [{ date: "2026-12-16", closed: true, intervals: [], note: null }] };
    expect(isOpenNow(closed, ZONE, at("05:00"))).toBe(false);
  });
});

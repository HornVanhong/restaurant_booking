import { describe, expect, it } from "vitest";

import {
  addDays,
  formatDate,
  formatDateTime,
  formatMoney,
  formatMonthShort,
  formatTime,
  todayIn,
  weekdayName,
  zoneLabel,
} from "./format";

const INSTANT = "2027-01-15T11:00:00Z";

describe("formatting (TC-101)", () => {
  it("shows the wall time of the restaurant's zone, whatever the runtime's zone", () => {
    expect(formatTime(INSTANT, "Asia/Phnom_Penh")).toBe("18:00");
    expect(formatTime(INSTANT, "America/New_York")).toBe("06:00");
    expect(formatDateTime(INSTANT, "Asia/Phnom_Penh", "en")).toBe("Friday, 15 January 2027, 18:00");
    expect(zoneLabel("Asia/Phnom_Penh", new Date(INSTANT))).toBe("GMT+7");
  });

  it("writes dates and weekdays in the page's language with Latin digits", () => {
    expect(formatDate("2027-01-15", "en")).toBe("Friday, 15 January 2027");
    expect(formatDate("2027-01-15", "km")).toBe("សុក្រ 15 មករា 2027");
    expect(formatDateTime(INSTANT, "Asia/Phnom_Penh", "km")).toBe("សុក្រ 15 មករា 2027, 18:00");
    expect(weekdayName(1, "en")).toBe("Monday");
    expect(weekdayName(7, "en")).toBe("Sunday");
    expect(weekdayName(1, "km")).toBe("ចន្ទ");
  });

  it("names the month of a calendar tile in Khmer, which Chromium cannot", () => {
    expect(formatMonthShort("2027-01-15", "en")).toBe("Jan");
    expect(formatMonthShort("2027-01-15", "km")).toBe("មករា");
    expect(formatMonthShort("2026-12-17", "km")).toBe("ធ្នូ");
  });

  it("formats exact decimal amounts", () => {
    expect(formatMoney({ amount: "8.50", currency: "USD" }, "en")).toBe("$8.50");
    expect(formatMoney({ amount: "1234567.10", currency: "USD" }, "en")).toBe("$1,234,567.10");
    expect(formatMoney({ amount: "8.50", currency: "USD" }, "km")).toBe("8.50$");
  });

  it("takes today from the restaurant's calendar, not UTC", () => {
    const lateUtc = new Date("2027-01-15T23:30:00Z");
    expect(todayIn("Asia/Phnom_Penh", lateUtc)).toBe("2027-01-16");
    expect(todayIn("America/New_York", lateUtc)).toBe("2027-01-15");
    expect(addDays("2027-01-30", 3)).toBe("2027-02-02");
  });
});

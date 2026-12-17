import { describe, expect, it } from "vitest";

import {
  addDays,
  formatDate,
  formatDateShort,
  formatDateTime,
  formatMoney,
  formatMonthShort,
  formatTime,
  instantAt,
  localTimeIn,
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

  it("writes a compact date for table cells in both languages", () => {
    expect(formatDateShort("2027-01-10", "en")).toBe("10 Jan 2027");
    expect(formatDateShort("2027-01-10", "km")).toBe("10 មករា 2027");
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

describe("instantAt and localTimeIn (FR-034, NFR-003)", () => {
  it("turns a restaurant's local date and time into an instant", () => {
    expect(instantAt("2027-01-15", "19:00", "Asia/Phnom_Penh")).toBe("2027-01-15T12:00:00.000Z");
    expect(instantAt("2027-01-01", "00:30", "Asia/Phnom_Penh")).toBe("2026-12-31T17:30:00.000Z");
    expect(instantAt("2027-07-01", "19:00", "Europe/Berlin")).toBe("2027-07-01T17:00:00.000Z");
  });

  it("takes the earlier offset in a daylight-saving overlap and moves a time in a gap forward", () => {
    expect(instantAt("2027-10-31", "02:30", "Europe/Berlin")).toBe("2027-10-31T00:30:00.000Z");
    expect(instantAt("2027-03-28", "02:30", "Europe/Berlin")).toBe("2027-03-28T01:30:00.000Z");
  });

  it("reads the local time of an instant", () => {
    expect(localTimeIn("2027-01-15T12:05:00Z", "Asia/Phnom_Penh")).toBe("19:05");
    expect(localTimeIn("2027-01-15T17:00:00Z", "Asia/Phnom_Penh")).toBe("00:00");
  });
});


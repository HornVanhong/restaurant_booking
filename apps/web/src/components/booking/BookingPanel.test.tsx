import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAvailability } from "@/lib/api/booking";
import { ApiError } from "@/lib/api/errors";
import type { Availability, BookingInfo } from "@/lib/api/types";
import { authValue, testUser, WithAuth } from "@/test/auth";

import { BookingPanel } from "./BookingPanel";

vi.mock("@/lib/api/booking", () => ({ getAvailability: vi.fn() }));

const booking: BookingInfo = {
  partySizeMin: 2,
  partySizeMax: 8,
  horizonDays: 30,
  slotIntervalMinutes: 30,
  durationMinutes: 90,
  customerCancelCutoffMinutes: 120,
  bookable: true,
};

const availability = (slots: Availability["slots"]): Availability => ({
  date: "2027-01-16",
  timeZone: "Asia/Phnom_Penh",
  partySize: 2,
  durationMinutes: 90,
  slots,
});
const oneSlot = availability([{ time: "18:00", startsAt: "2027-01-16T11:00:00Z" }]);

function renderPanel(auth = authValue(), info = booking) {
  return render(
    <WithAuth value={auth}>
      <BookingPanel slug="bistro" timeZone="Asia/Phnom_Penh" booking={info} />
    </WithAuth>,
  );
}

const find = () => fireEvent.click(screen.getByRole("button", { name: "Find times" }));

describe("BookingPanel (TC-104)", () => {
  beforeEach(() => {
    // 23:30 UTC on the 15th is already the 16th in Phnom Penh.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-15T23:30:00Z"));
    vi.mocked(getAvailability).mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("limits the date and party size to the restaurant's rules", () => {
    renderPanel();

    const date = screen.getByLabelText("Date");
    expect(date).toHaveAttribute("min", "2027-01-16");
    expect(date).toHaveAttribute("max", "2027-02-15");
    expect(date).toHaveValue("2027-01-16");
    const party = screen.getByLabelText("Party size");
    expect(party).toHaveValue("2");
    expect(screen.getAllByRole("option").map((o) => o.getAttribute("value"))).toEqual(["2", "3", "4", "5", "6", "7", "8"]);
  });

  it("offers times as radios, announces the count and links to the review page", async () => {
    vi.mocked(getAvailability).mockResolvedValue(oneSlot);
    renderPanel(authValue({ status: "authenticated", user: testUser() }));

    find();

    const slot = await screen.findByRole("radio", { name: "18:00" });
    expect(screen.getByRole("status")).toHaveTextContent("1 time available");
    expect(screen.getByText(/restaurant's local time \(GMT\+7\)/)).toBeInTheDocument();
    expect(getAvailability).toHaveBeenCalledWith("bistro", "2027-01-16", 2);
    expect(screen.queryByRole("link", { name: "Continue" })).not.toBeInTheDocument();

    fireEvent.click(slot);

    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute(
      "href",
      "/en/restaurants/bistro/book?date=2027-01-16&partySize=2&startsAt=2027-01-16T11%3A00%3A00Z",
    );
  });

  it("sends a visitor through sign-in and keeps the selection", async () => {
    vi.mocked(getAvailability).mockResolvedValue(oneSlot);
    renderPanel();

    find();
    fireEvent.click(await screen.findByRole("radio", { name: "18:00" }));

    const href = screen.getByRole("link", { name: "Continue" }).getAttribute("href")!;
    expect(href.startsWith("/en/login?next=")).toBe(true);
    expect(new URL(href, "http://x").searchParams.get("next")).toContain("/en/restaurants/bistro/book?date=2027-01-16");
  });

  it("tells owners that booking needs a customer account", async () => {
    vi.mocked(getAvailability).mockResolvedValue(oneSlot);
    renderPanel(authValue({ status: "authenticated", user: testUser({ role: "RESTAURANT_OWNER" }) }));

    find();

    expect(await screen.findByText("Booking needs a customer account.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Continue" })).not.toBeInTheDocument();
  });

  it("says when there are no times", async () => {
    vi.mocked(getAvailability).mockResolvedValue(availability([]));
    renderPanel();

    find();

    expect(await screen.findByText(/No tables are available for 2 people/)).toBeInTheDocument();
  });

  it("shows a catalog message when the lookup fails", async () => {
    vi.mocked(getAvailability).mockRejectedValue(ApiError.network());
    renderPanel();

    find();

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Please try again.");
  });

  it("rejects a date outside the booking window without calling the API", () => {
    renderPanel();
    const date = screen.getByLabelText("Date");
    fireEvent.change(date, { target: { value: "2027-03-30" } });

    find();

    expect(screen.getByRole("alert")).toHaveTextContent("Choose a date between");
    expect(date).toHaveAttribute("aria-invalid", "true");
    expect(date).toHaveFocus();
    expect(getAvailability).not.toHaveBeenCalled();
  });

  it("has no controls when the restaurant is not bookable", () => {
    renderPanel(authValue(), { ...booking, bookable: false });

    expect(screen.getByText("Online booking is not available for this restaurant yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

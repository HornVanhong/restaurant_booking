import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createReservation } from "@/lib/api/booking";
import { ApiError } from "@/lib/api/errors";
import type { Reservation, RestaurantDetail } from "@/lib/api/types";
import { authValue, WithAuth } from "@/test/auth";

import { ReviewForm } from "./ReviewForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/booking", () => ({ createReservation: vi.fn() }));

const restaurant = {
  slug: "bistro",
  name: "Bistro",
  timeZone: "Asia/Phnom_Penh",
  booking: { customerCancelCutoffMinutes: 120, durationMinutes: 90 },
} as RestaurantDetail;

function renderForm() {
  render(
    <WithAuth value={authValue()}>
      <ReviewForm restaurant={restaurant} date="2027-01-16" partySize={2} startsAt="2027-01-16T11:00:00Z" />
    </WithAuth>,
  );
}

const confirm = () => fireEvent.click(screen.getByRole("button", { name: /Confirm reservation|Confirming…/ }));
const notes = () => screen.getByRole("textbox");
const sentKeys = () => vi.mocked(createReservation).mock.calls.map((call) => call[2]);

describe("ReviewForm (TC-105)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-14T03:00:00Z"));
    push.mockReset();
    vi.mocked(createReservation).mockReset();
  });

  afterEach(() => vi.useRealTimers());

  it("says so when the chosen time can no longer be cancelled online", () => {
    vi.setSystemTime(new Date("2027-01-16T10:00:00Z"));
    renderForm();

    expect(screen.getByText(/This booking can't be cancelled online/)).toBeInTheDocument();
    expect(screen.queryByText(/You can cancel until/)).not.toBeInTheDocument();
  });

  it("shows the selection and the cancellation deadline in the restaurant's time", () => {
    renderForm();

    expect(screen.getByText(/Saturday, 16 January 2027, 18:00 \(GMT\+7\)/)).toBeInTheDocument();
    expect(screen.getByText("You can cancel until Saturday, 16 January 2027, 16:00.")).toBeInTheDocument();
  });

  it("retries with the same idempotency key, and uses a new one when the request changes", async () => {
    vi.mocked(createReservation).mockRejectedValue(ApiError.network());
    renderForm();

    confirm();
    await screen.findByRole("alert");
    confirm();
    await vi.waitFor(() => expect(createReservation).toHaveBeenCalledTimes(2));
    await screen.findByRole("alert");
    fireEvent.change(notes(), { target: { value: "Window seat" } });
    confirm();
    await vi.waitFor(() => expect(createReservation).toHaveBeenCalledTimes(3));

    const [first, second, third] = sentKeys();
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it("sends one request at a time and opens the confirmation", async () => {
    let finish!: (reservation: Reservation) => void;
    vi.mocked(createReservation).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderForm();

    confirm();
    confirm();
    expect(createReservation).toHaveBeenCalledOnce();

    finish({ id: "r1" } as Reservation);
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/en/account/reservations/r1?created=1"));
  });

  it.each([
    [409, "SLOT_UNAVAILABLE", "This time is no longer available.", "Choose another time"],
    [422, "SLOT_NOT_OFFERED", "This time is no longer available.", "Choose another time"],
    [409, "OVERLAPPING_RESERVATION", "You already have a reservation here", "View my reservations"],
    [422, "RESERVATION_LIMIT_REACHED", "at most 5 upcoming reservations", "View my reservations"],
  ])("explains %i %s and offers a way on", async (status, code, message, action) => {
    vi.mocked(createReservation).mockRejectedValue(new ApiError(status, code, "api text"));
    renderForm();

    confirm();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(alert).not.toHaveTextContent("api text");
    expect(alert.querySelector("a")).toHaveTextContent(action);
  });

  it("puts a notes error on the field", async () => {
    vi.mocked(createReservation).mockRejectedValue(
      new ApiError(400, "VALIDATION_FAILED", "Invalid", [{ field: "notes", message: "api text" }]),
    );
    renderForm();

    confirm();

    await vi.waitFor(() => expect(notes()).toHaveAttribute("aria-invalid", "true"));
    expect(notes()).toHaveAccessibleDescription("Check your notes.");
    expect(notes()).toHaveFocus();
  });

  it("does not send notes over 500 characters", () => {
    renderForm();
    fireEvent.change(notes(), { target: { value: "x".repeat(501) } });

    confirm();

    expect(notes()).toHaveAccessibleDescription("Use 500 characters or fewer.");
    expect(screen.getByRole("alert")).toHaveTextContent("Please check the highlighted fields.");
    expect(createReservation).not.toHaveBeenCalled();
  });
});

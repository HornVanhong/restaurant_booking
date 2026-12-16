import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { cancelByRestaurant, completeReservation, markNoShow } from "@/lib/api/owner";
import type { OwnerReservation, ReservationStatus } from "@/lib/api/types";

import { ReservationRow } from "./ReservationRow";
import { click, renderOwner, submitFormOf, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({
  cancelByRestaurant: vi.fn(),
  completeReservation: vi.fn(),
  markNoShow: vi.fn(),
}));

const START = "2027-01-16T11:00:00Z";
const BEFORE = Date.parse("2027-01-16T10:00:00Z");
const AFTER = Date.parse(START);

const reservation: OwnerReservation = {
  id: "v1",
  reference: "AB12CD34",
  status: "CONFIRMED",
  startsAt: START,
  endsAt: "2027-01-16T12:30:00Z",
  localDate: "2027-01-16",
  localTime: "18:00",
  partySize: 2,
  table: { id: "t1", label: "A1" },
  guest: { name: "Sok Dara", phone: null },
  notes: null,
  cancelledBy: null,
  cancellationReason: null,
  source: "ONLINE",
};

const onChanged = vi.fn();
const onStale = vi.fn();

function renderRow(now: number, status: ReservationStatus = "CONFIRMED") {
  renderOwner(
    <ul>
      <ReservationRow
        restaurantId="r1"
        timeZone="Asia/Phnom_Penh"
        reservation={{ ...reservation, status }}
        now={now}
        onChanged={onChanged}
        onStale={onStale}
      />
    </ul>,
  );
}

const confirm = (name: string) => submitFormOf(within(screen.getByRole("dialog")).getByRole("button", { name }));
const action = (name: string) => screen.queryByRole("button", { name: new RegExp(`^${name}`) });

describe("owner reservation row (TC-132)", () => {
  beforeEach(() => {
    onChanged.mockReset();
    onStale.mockReset();
    vi.mocked(cancelByRestaurant).mockReset().mockResolvedValue({ ...reservation, status: "CANCELLED" });
    vi.mocked(completeReservation).mockReset().mockResolvedValue({ ...reservation, status: "COMPLETED" });
    vi.mocked(markNoShow).mockReset().mockResolvedValue({ ...reservation, status: "NO_SHOW" });
  });

  it("shows the time in the restaurant's zone and says when there is no phone", () => {
    renderRow(BEFORE);
    expect(screen.getByRole("listitem")).toHaveTextContent("18:00–19:30");
    expect(screen.getByText("No phone")).toBeInTheDocument();
  });

  it("only cancels before the start, and needs a reason", async () => {
    renderRow(BEFORE);
    expect(action("Mark completed")).not.toBeInTheDocument();
    expect(action("Mark missed")).not.toBeInTheDocument();
    click(/^Cancel booking/);
    confirm("Cancel booking");
    expect(await screen.findByText("Give a reason of 1 to 500 characters.")).toBeInTheDocument();
    expect(cancelByRestaurant).not.toHaveBeenCalled();

    type(screen.getByLabelText("Reason"), "Kitchen closed");
    confirm("Cancel booking");
    await waitFor(() => expect(cancelByRestaurant).toHaveBeenCalledWith("r1", "v1", "Kitchen closed"));
    expect(onChanged).toHaveBeenCalledWith(expect.anything(), "owner.reservations.cancelled");
  });

  it.each([
    ["Mark completed", completeReservation, "owner.reservations.completed"],
    ["Mark missed", markNoShow, "owner.reservations.markedNoShow"],
  ] as const)("offers %s from the start and confirms it first", async (name, call, message) => {
    renderRow(AFTER);
    expect(action("Cancel booking")).not.toBeInTheDocument();
    click(new RegExp(`^${name}`));
    expect(call).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent("This can't be changed afterwards.");
    confirm(name);
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(expect.anything(), message));
  });

  it.each(["CANCELLED", "COMPLETED", "NO_SHOW"] as const)("offers nothing for %s", (status) => {
    renderRow(AFTER, status);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("reports a reservation that changed elsewhere", async () => {
    vi.mocked(completeReservation).mockRejectedValue(new ApiError(409, "INVALID_STATUS_TRANSITION", "changed"));
    renderRow(AFTER);
    click(/^Mark completed/);
    confirm("Mark completed");
    await waitFor(() => expect(onStale).toHaveBeenCalled());
    expect(onChanged).not.toHaveBeenCalled();
  });
});

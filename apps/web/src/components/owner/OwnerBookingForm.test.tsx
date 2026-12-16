import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { createOwnerReservation } from "@/lib/api/owner";
import type { DiningTable, OwnerReservation } from "@/lib/api/types";

import { OwnerBookingForm } from "./OwnerBookingForm";
import { renderOwner, submitFormOf, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({ createOwnerReservation: vi.fn() }));

const ZONE = "Asia/Phnom_Penh";
/** 2027-01-16 18:42 in Phnom Penh. */
const NOW = new Date("2027-01-16T11:42:30Z");

const tables: DiningTable[] = [
  { id: "t2", label: "Two", minCapacity: 1, capacity: 2, area: null, active: true },
  { id: "t4", label: "Four", minCapacity: 2, capacity: 4, area: null, active: true },
  { id: "t8", label: "Eight", minCapacity: 5, capacity: 8, area: null, active: true },
  { id: "tx", label: "Patio", minCapacity: 1, capacity: 4, area: null, active: false },
];

function renderForm(onCreated = vi.fn()) {
  renderOwner(
    <OwnerBookingForm
      restaurantId="r1"
      timeZone={ZONE}
      tables={tables}
      onCreated={onCreated}
      onClose={vi.fn()}
      now={() => NOW}
    />,
  );
  return onCreated;
}

const tableOptions = () =>
  within(screen.getByLabelText("Table"))
    .getAllByRole("option")
    .map((o) => o.textContent);

describe("owner booking form (TC-233, FR-034)", () => {
  beforeEach(() => vi.mocked(createOwnerReservation).mockReset());

  it("lists only the active tables that seat the party, and forgets a table that no longer fits", () => {
    renderForm();
    expect(tableOptions()).toEqual(["Assign automatically", "Two · 1–2 seats", "Four · 2–4 seats"]);
    type(screen.getByLabelText("Table"), "t4");
    type(screen.getByLabelText("Party size"), "6");
    expect(tableOptions()).toEqual(["Assign automatically", "Eight · 5–8 seats"]);
    expect(screen.getByLabelText("Table")).toHaveValue("");
  });

  it("fills in the restaurant's current date and time for a walk-in", () => {
    renderForm();
    fireEvent.click(screen.getByRole("radio", { name: "Walk-in" }));
    expect(screen.getByLabelText("Date")).toHaveValue("2027-01-16");
    expect(screen.getByLabelText("Time")).toHaveValue("18:42");
  });

  it("checks the fields before sending anything", async () => {
    renderForm();
    type(screen.getByLabelText("Guest phone (optional)"), "012-345");
    submitFormOf(screen.getByLabelText("Guest name"));
    expect(await screen.findByText("Enter the guest's name, up to 100 characters.")).toBeInTheDocument();
    expect(screen.getByText("Use 8 to 20 digits, optionally starting with +.")).toBeInTheDocument();
    expect(screen.getByText("Choose a time.")).toBeInTheDocument();
    expect(screen.getByLabelText("Guest name")).toHaveAttribute("aria-invalid", "true");
    expect(createOwnerReservation).not.toHaveBeenCalled();
  });

  it("sends the SPEC-010 body with the restaurant's time and one key per draft", async () => {
    const created = { id: "v1", reference: "AB12CD34", localDate: "2027-01-20" } as OwnerReservation;
    vi.mocked(createOwnerReservation).mockRejectedValueOnce(new ApiError(500, "INTERNAL_ERROR", "x"));
    vi.mocked(createOwnerReservation).mockResolvedValueOnce(created);
    const onCreated = renderForm();
    type(screen.getByLabelText("Guest name"), "  Sokha ");
    type(screen.getByLabelText("Guest phone (optional)"), "+85512345678");
    type(screen.getByLabelText("Date"), "2027-01-20");
    type(screen.getByLabelText("Time"), "19:07");
    type(screen.getByLabelText("Party size"), "3");
    type(screen.getByLabelText("Table"), "t4");
    type(screen.getByLabelText("Notes (optional)"), "Window");
    submitFormOf(screen.getByLabelText("Guest name"));
    await waitFor(() => expect(createOwnerReservation).toHaveBeenCalledTimes(1));
    submitFormOf(screen.getByLabelText("Guest name")); // the same draft again, after an error
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));

    const [first, second] = vi.mocked(createOwnerReservation).mock.calls;
    expect(first[0]).toBe("r1");
    expect(first[1]).toEqual({
      source: "PHONE",
      guestName: "Sokha",
      guestPhone: "+85512345678",
      startsAt: "2027-01-20T12:07:00.000Z",
      partySize: 3,
      notes: "Window",
      tableId: "t4",
    });
    expect(second[2]).toBe(first[2]);
  });

  it("shows API field errors on their fields and a taken table as a notice", async () => {
    vi.mocked(createOwnerReservation).mockRejectedValueOnce(
      new ApiError(400, "VALIDATION_FAILED", "x", [{ field: "startsAt", message: "outside hours" }]),
    );
    vi.mocked(createOwnerReservation).mockRejectedValueOnce(new ApiError(409, "SLOT_UNAVAILABLE", "x"));
    renderForm();
    type(screen.getByLabelText("Guest name"), "Sokha");
    type(screen.getByLabelText("Time"), "23:30");
    submitFormOf(screen.getByLabelText("Guest name"));
    expect(
      await screen.findByText(
        "Choose a time within opening hours, no more than 30 minutes ago and within your booking window.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Time")).toHaveAttribute("aria-invalid", "true");

    type(screen.getByLabelText("Time"), "19:00");
    submitFormOf(screen.getByLabelText("Guest name"));
    expect(
      await screen.findByText(
        "That table, or every table that fits, is taken at this time. Choose another time or table.",
      ),
    ).toBeInTheDocument();
  });
});

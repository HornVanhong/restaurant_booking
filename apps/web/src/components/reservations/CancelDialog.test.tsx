import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cancelMyReservation, getMyReservation, getRestaurant } from "@/lib/api/booking";
import { ApiError } from "@/lib/api/errors";
import type { Reservation, RestaurantDetail } from "@/lib/api/types";
import { authValue, testUser, WithAuth } from "@/test/auth";

import { ReservationDetail } from "./ReservationDetail";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/en/account/reservations/r1",
  useParams: () => ({ id: "r1" }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/api/booking", () => ({
  getMyReservation: vi.fn(),
  cancelMyReservation: vi.fn(),
  getRestaurant: vi.fn(),
}));

const reservation: Reservation = {
  id: "r1",
  reference: "AB12CD34",
  status: "CONFIRMED",
  restaurant: { slug: "bistro", name: "Bistro", timeZone: "Asia/Phnom_Penh" },
  startsAt: "2027-01-16T11:00:00Z",
  endsAt: "2027-01-16T12:30:00Z",
  localDate: "2027-01-16",
  localTime: "18:00",
  partySize: 2,
  notes: null,
  cancellable: true,
  cancellationDeadline: "2027-01-16T09:00:00Z",
  cancelledBy: null,
  cancellationReason: null,
  createdAt: "2026-12-14T00:00:00Z",
};

async function renderDetail(value: Partial<Reservation> = {}) {
  vi.mocked(getMyReservation).mockResolvedValue({ ...reservation, ...value });
  render(
    <WithAuth value={authValue({ status: "authenticated", user: testUser() })}>
      <ReservationDetail />
    </WithAuth>,
  );
  await screen.findByText("AB12CD34");
}

const opener = () => screen.getByRole("button", { name: "Cancel reservation" });
const openDialog = () => {
  fireEvent.click(opener());
  return screen.getByRole("dialog");
};
const submit = (dialog: HTMLElement) => fireEvent.submit(dialog.querySelector("form")!);

describe("cancelling a reservation (TC-106)", () => {
  beforeEach(() => {
    vi.mocked(cancelMyReservation).mockReset();
    vi.mocked(getMyReservation).mockReset();
    vi.mocked(getRestaurant).mockResolvedValue({ phone: "+85512345678" } as RestaurantDetail);
  });

  it("offers no button after the deadline, only the phone number", async () => {
    await renderDetail({ cancellable: false });

    expect(screen.queryByRole("button", { name: "Cancel reservation" })).not.toBeInTheDocument();
    expect(screen.getByText(/The cancellation deadline has passed/)).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Call +85512345678" })).toHaveAttribute("href", "tel:+85512345678");
  });

  it("moves focus into the dialog and back to the button on Escape", async () => {
    await renderDetail();

    const dialog = openDialog();
    expect(screen.getByRole("textbox")).toHaveFocus();

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener()).toHaveFocus();
    expect(cancelMyReservation).not.toHaveBeenCalled();
  });

  it("cancels, announces it and shows the new status", async () => {
    vi.mocked(cancelMyReservation).mockResolvedValue({
      ...reservation,
      status: "CANCELLED",
      cancellable: false,
      cancelledBy: "CUSTOMER",
    });
    await renderDetail();

    submit(openDialog());

    const status = await screen.findByText("Reservation cancelled.");
    expect(status).toHaveAttribute("role", "status");
    await vi.waitFor(() => expect(status).toHaveFocus());
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(cancelMyReservation).toHaveBeenCalledWith("r1", "");
  });

  it("shows the deadline message and reloads when the window has passed", async () => {
    vi.mocked(cancelMyReservation).mockRejectedValue(new ApiError(409, "CANCELLATION_WINDOW_PASSED", "api text"));
    await renderDetail();

    submit(openDialog());

    expect(await screen.findByRole("alert")).toHaveTextContent("The cancellation deadline has passed.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await vi.waitFor(() => expect(getMyReservation).toHaveBeenCalledTimes(2));
  });
});

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { click, type } from "@/components/owner/testKit";
import { cancelByAdmin, listAdminReservations, type AdminReservation } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import { todayIn } from "@/lib/i18n/format";

import { Reservations } from "./Reservations";
import { renderAdmin } from "./testKit";

let search = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));
vi.mock("@/lib/api/admin", () => ({ listAdminReservations: vi.fn(), cancelByAdmin: vi.fn() }));

const reservation = (over: Partial<AdminReservation> = {}): AdminReservation => ({
  id: "r1",
  reference: "ABCD2345",
  restaurant: { id: "rest1", name: "Lotus Courtyard", timeZone: "Asia/Phnom_Penh" },
  startsAt: "2099-01-02T05:00:00Z",
  endsAt: "2099-01-02T06:30:00Z",
  localDate: "2099-01-02",
  localTime: "12:00",
  partySize: 2,
  status: "CONFIRMED",
  guestName: "Dara Sok",
  cancelledBy: null,
  source: "ONLINE",
  ...over,
});
const page = (items: AdminReservation[]) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 });
const lastQuery = () => vi.mocked(listAdminReservations).mock.lastCall?.[0];
/** The page keeps an empty notice region beside its count, so the status wanted is the one with this text. */
const statusWith = (text: string) =>
  waitFor(() => {
    const found = screen.getAllByRole("status").find((el) => el.textContent === text);
    expect(found, text).toBeDefined();
    return found!;
  });
/** The breadcrumb is a list too, so rows are found by the booking reference they show. */
const rowsNow = () => screen.queryAllByRole("listitem").filter((li) => li.textContent?.includes("ABCD2345"));
const rows = () =>
  waitFor(() => {
    const found = rowsNow();
    expect(found.length).toBeGreaterThan(0);
    return found;
  });
const chip = (name: string) => screen.getByRole("button", { name });

describe("administrator reservations (TC-173)", () => {
  beforeEach(() => {
    search = "";
    vi.mocked(listAdminReservations)
      .mockReset()
      .mockResolvedValue(page([reservation()]));
    vi.mocked(cancelByAdmin).mockReset();
  });

  it("shows each booking in its own restaurant's time zone", async () => {
    vi.mocked(listAdminReservations).mockResolvedValue(
      page([
        reservation({ id: "a" }),
        reservation({
          id: "b",
          restaurant: { id: "rest2", name: "Sakura", timeZone: "Asia/Tokyo" },
          startsAt: "2099-01-02T03:00:00Z",
          endsAt: "2099-01-02T04:30:00Z",
        }),
        reservation({
          id: "c",
          restaurant: { id: "rest3", name: "Hudson", timeZone: "America/New_York" },
          startsAt: "2099-01-02T17:00:00Z",
          endsAt: "2099-01-02T18:30:00Z",
        }),
      ]),
    );
    renderAdmin(<Reservations />);

    const found = await rows();
    expect(found[0]).toHaveTextContent("12:00–13:30 (GMT+7)");
    expect(found[1]).toHaveTextContent("12:00–13:30 (GMT+9)");
    expect(found[2]).toHaveTextContent("12:00–13:30 (GMT-5)");
    await statusWith("3 reservations");
  });

  it("sends the backend's own status value for each chip, and none for All", async () => {
    renderAdmin(<Reservations />);
    await rows();
    expect(lastQuery()).toMatchObject({ status: undefined });
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");

    for (const [label, value] of [
      ["Confirmed", "CONFIRMED"],
      ["Completed", "COMPLETED"],
      ["Cancelled", "CANCELLED"],
      ["Missed", "NO_SHOW"],
    ]) {
      click(new RegExp(`^${label}$`));
      await waitFor(() => expect(lastQuery()).toMatchObject({ status: value }));
      expect(chip(label)).toHaveAttribute("aria-pressed", "true");
      expect(chip("All")).toHaveAttribute("aria-pressed", "false");
    }
    click(/^All$/);
    await waitFor(() => expect(lastQuery()).toMatchObject({ status: undefined }));
  });

  it("clears the filters back to today but keeps the restaurant the list is narrowed to", async () => {
    search = "restaurantId=rest9";
    renderAdmin(<Reservations />);
    await rows();
    const today = todayIn("Asia/Phnom_Penh");
    const clear = screen.getByRole("button", { name: "Clear filters" });
    expect(clear).toBeDisabled();

    click(/^Missed$/);
    type(screen.getByLabelText("Booking reference"), "ABCD2345");
    click("Search");
    await waitFor(() => expect(lastQuery()).toEqual({ reference: "ABCD2345", page: 0 }));
    expect(clear).toBeEnabled();

    fireEvent.click(clear);
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ from: today, to: today, status: undefined, restaurantId: "rest9", page: 0 }),
    );
    expect(screen.getByLabelText("Booking reference")).toHaveValue("");
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
    expect(clear).toBeDisabled();
    expect(screen.getByRole("button", { name: "Show all restaurants" })).toBeInTheDocument();
  });

  it("narrows to one restaurant from a row, and shows the way back", async () => {
    renderAdmin(<Reservations />);
    await rows();
    expect(screen.getByRole("button", { name: /^Only this restaurant/ })).toBeInTheDocument();
    click(/^Only this restaurant/);

    await waitFor(() => expect(lastQuery()).toMatchObject({ restaurantId: "rest1" }));
    expect(screen.getByText("Restaurant: Lotus Courtyard")).toBeInTheDocument();
    click("Show all restaurants");
    await waitFor(() => expect(lastQuery()).toMatchObject({ restaurantId: "" }));
  });

  it("says why a cancelled booking was cancelled and offers no cancel button for it", async () => {
    vi.mocked(listAdminReservations).mockResolvedValue(
      page([reservation({ status: "CANCELLED", cancelledBy: "ADMIN" })]),
    );
    renderAdmin(<Reservations />);

    const row = (await rows())[0];
    expect(within(row).getByText("Cancelled by the platform")).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: /^Cancel reservation/ })).not.toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "Lotus Courtyard" })).toHaveAttribute(
      "href",
      "/en/admin/restaurants/rest1",
    );
  });

  async function cancelWith(reason: string) {
    renderAdmin(<Reservations />);
    await rows();
    click(/^Cancel reservation: Lotus Courtyard 12:00 Dara Sok$/);
    const dialog = screen.getByRole("dialog");
    type(within(dialog).getByRole("textbox"), reason);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel reservation" }));
  }

  it("cancels with a reason, then reloads the list", async () => {
    vi.mocked(cancelByAdmin).mockResolvedValue(reservation({ status: "CANCELLED", cancelledBy: "ADMIN" }));
    await cancelWith("Flooding");

    await waitFor(() => expect(cancelByAdmin).toHaveBeenCalledWith("r1", "Flooding"));
    expect(await screen.findByText("The reservation is cancelled.")).toBeInTheDocument();
    await waitFor(() => expect(listAdminReservations).toHaveBeenCalledTimes(2));
  });

  it("reloads and explains when the booking changed in the meantime (409)", async () => {
    vi.mocked(cancelByAdmin).mockRejectedValue(new ApiError(409, "RESERVATION_NOT_CANCELLABLE", "changed"));
    await cancelWith("Flooding");

    expect(
      await screen.findByText("This was changed somewhere else. The page now shows the current details."),
    ).toBeInTheDocument();
    await waitFor(() => expect(listAdminReservations).toHaveBeenCalledTimes(2));
  });

  it("explains an empty day, and an empty filter with a way out", async () => {
    vi.mocked(listAdminReservations).mockResolvedValue(page([]));
    renderAdmin(<Reservations />);

    await statusWith("No reservations match.");
    expect(screen.getByText(/Nothing is booked for today/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Clear filters" })).toHaveLength(1);

    click(/^Missed$/);
    expect(await screen.findByText("Try another date range, status or reference.")).toBeInTheDocument();
    const [, inList] = screen.getAllByRole("button", { name: "Clear filters" });
    fireEvent.click(inList);
    await waitFor(() => expect(lastQuery()).toMatchObject({ status: undefined }));
    expect(await screen.findByText(/Nothing is booked for today/)).toBeInTheDocument();
  });

  it("holds the place of the list with a skeleton while it loads", () => {
    vi.mocked(listAdminReservations).mockReturnValue(new Promise(() => {}));
    const { container } = renderAdmin(<Reservations />);

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows an error with a retry, and the list once it works", async () => {
    vi.mocked(listAdminReservations).mockRejectedValueOnce(new ApiError(500, "INTERNAL", "boom"));
    renderAdmin(<Reservations />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    click("Try again");
    expect((await rows())[0]).toHaveTextContent("Dara Sok");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { click, type } from "@/components/owner/testKit";
import { getStatistics, listAdminRestaurants, type Statistics } from "@/lib/api/admin";

import { Overview } from "./Overview";
import { renderAdmin } from "./testKit";

vi.mock("@/lib/api/admin", () => ({
  getStatistics: vi.fn(),
  listAdminRestaurants: vi.fn(),
  listAuditEvents: vi.fn().mockResolvedValue({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0 }),
}));
// The daily chart asks for statistics day by day; it has its own test.
vi.mock("./DailyReservations", () => ({ DailyReservations: () => null }));

const data: Statistics = {
  from: null,
  to: null,
  users: { CUSTOMER: 7, RESTAURANT_OWNER: 3, ADMIN: 1, total: 11 },
  restaurants: { DRAFT: 1, PENDING_REVIEW: 2, APPROVED: 4, REJECTED: 0, SUSPENDED: 1, total: 8 },
  reservations: { CONFIRMED: 5, CANCELLED: 2, COMPLETED: 9, NO_SHOW: 1, total: 17 },
};

describe("administrator overview (TC-167)", () => {
  beforeEach(() => {
    vi.mocked(getStatistics).mockReset().mockResolvedValue(data);
    vi.mocked(listAdminRestaurants)
      .mockReset()
      .mockResolvedValue({ items: [], page: 0, size: 1, totalElements: 2, totalPages: 2 });
  });

  it("shows each total with a table of the same numbers", async () => {
    renderAdmin(<Overview />);

    const accounts = await screen.findByRole("region", { name: "Accounts" });
    expect(accounts).toHaveTextContent("11");
    expect(within(accounts).getByRole("row", { name: "Restaurant owner 3" })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Restaurants" })).getByRole("row", { name: "Waiting for review 2" }));
    expect(screen.getByRole("region", { name: "Reservations" })).toHaveTextContent("17");
    expect(await screen.findByRole("link", { name: "2 restaurants are waiting for review" })).toHaveAttribute(
      "href",
      "/en/admin/restaurants",
    );
    expect(getStatistics).toHaveBeenCalledWith(undefined, undefined);
  });

  it("refuses an incomplete or backwards range without a request", async () => {
    renderAdmin(<Overview />);
    await screen.findByRole("region", { name: "Accounts" });

    type(screen.getByLabelText("From"), "2027-01-10");
    click("Show range");
    expect(screen.getByText("Give both dates, with the end on or after the start.")).toBeInTheDocument();
    type(screen.getByLabelText("To"), "2027-01-01");
    click("Show range");
    expect(getStatistics).toHaveBeenCalledTimes(1);

    type(screen.getByLabelText("To"), "2027-01-20");
    click("Show range");
    expect(await screen.findByText(/from Sunday, 10 January 2027 to Wednesday, 20 January 2027/)).toBeInTheDocument();
    expect(getStatistics).toHaveBeenLastCalledWith("2027-01-10", "2027-01-20");
  });
});

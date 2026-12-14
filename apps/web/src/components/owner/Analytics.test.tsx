import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAnalytics } from "@/lib/api/owner";
import type { Analytics as Figures, AnalyticsDay } from "@/lib/api/types";
import { addDays } from "@/lib/i18n/format";

import { Analytics } from "./Analytics";
import { axisTop } from "./CoversChart";
import { click, renderOwner, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({ getAnalytics: vi.fn() }));

const empty = { confirmed: 0, completed: 0, cancelled: 0, noShow: 0, covers: 0 };

function figures(from: string, length: number, busy: Partial<AnalyticsDay> = {}): Figures {
  const days = Array.from({ length }, (_, i) => ({ date: addDays(from, i), ...empty, ...(i === 1 ? busy : {}) }));
  const reservations = (busy.confirmed ?? 0) + (busy.cancelled ?? 0);
  const covers = busy.covers ?? 0;
  const none = { reservations: 0, covers: 0 };
  return {
    from,
    to: addDays(from, length - 1),
    timeZone: "Asia/Phnom_Penh",
    totals: { reservations, covers },
    byStatus: {
      CONFIRMED: { reservations: busy.confirmed ?? 0, covers },
      COMPLETED: none,
      CANCELLED: { reservations: busy.cancelled ?? 0, covers: 2 },
      NO_SHOW: none,
    },
    days,
  };
}

const render = () => renderOwner(<Analytics restaurantId="r1" timeZone="Asia/Phnom_Penh" />);

describe("booking figures (TC-133)", () => {
  beforeEach(() => vi.mocked(getAnalytics).mockReset());

  it("shows totals, status tiles, a bar per day and the same numbers in a table", async () => {
    vi.mocked(getAnalytics).mockResolvedValue(figures("2027-01-01", 3, { confirmed: 3, cancelled: 1, covers: 9 }));
    render();
    const chart = await screen.findByRole("img", { name: "Guests per day" });
    expect(within(chart).getAllByTestId("bar").map((b) => b.dataset.value)).toEqual(["0", "9", "0"]);
    expect(screen.getByText("Cancelled", { selector: "dt" }).parentElement).toHaveTextContent("12 guests");
    const table = screen.getByRole("table", { name: "Figures per day" });
    const row = within(table).getByRole("row", { name: /2 January 2027/ });
    expect(within(row).getAllByRole("cell").map((c) => c.textContent)).toEqual(["3", "0", "1", "0", "9"]);
  });

  it("groups a long range by month", async () => {
    vi.mocked(getAnalytics).mockResolvedValue(figures("2027-01-01", 63, { confirmed: 1, covers: 4 }));
    render();
    const chart = await screen.findByRole("img", { name: "Guests per month" });
    expect(within(chart).getAllByTestId("bar")).toHaveLength(3);
    const table = screen.getByRole("table", { name: "Figures per month" });
    expect(within(table).getByRole("row", { name: /January 2027/ })).toHaveTextContent("4");
  });

  it("says when the period is empty and refuses a range over 366 days", async () => {
    vi.mocked(getAnalytics).mockResolvedValue(figures("2027-01-01", 3));
    render();
    expect(await screen.findByText("No reservations in this period.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    type(screen.getByLabelText("From"), "2027-01-01");
    type(screen.getByLabelText("To"), "2028-01-02");
    click("Show figures");
    expect(await screen.findByText(/at most 366 days/)).toBeInTheDocument();
    expect(getAnalytics).toHaveBeenCalledTimes(1);
  });

  it("keeps the axis top and middle on whole numbers", () => {
    expect([0, 3, 9, 11, 41].map(axisTop)).toEqual([2, 4, 10, 20, 100]);
  });
});

import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getStatistics, type Statistics } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import { addDays, todayIn } from "@/lib/i18n/format";

import { axis, DailyReservations } from "./DailyReservations";
import { renderAdmin } from "./testKit";

vi.mock("@/lib/api/admin", () => ({ getStatistics: vi.fn() }));

const day = (total: number): Statistics => ({
  from: null,
  to: null,
  users: { CUSTOMER: 0, RESTAURANT_OWNER: 0, ADMIN: 0, total: 0 },
  restaurants: {
    DRAFT: 0,
    PENDING_REVIEW: 0,
    APPROVED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
    total: 0,
  },
  reservations: {
    CONFIRMED: total,
    CANCELLED: 0,
    COMPLETED: 0,
    NO_SHOW: 0,
    total,
  },
});

describe("reservations per day on the overview (CHORE-048)", () => {
  // A block body: a function returned from beforeEach would run again as its teardown.
  beforeEach(() => {
    vi.mocked(getStatistics).mockReset();
  });

  it("asks for each of 14 days on its own and lists the counts", async () => {
    const today = todayIn("Asia/Phnom_Penh");
    vi.mocked(getStatistics).mockImplementation(async (from) => day(from === today ? 4 : 1));
    renderAdmin(<DailyReservations refresh={0} />);

    const table = await screen.findByRole("table", {
      name: "Reservations per day",
    });
    expect(getStatistics).toHaveBeenCalledTimes(14);
    expect(getStatistics).toHaveBeenCalledWith(addDays(today, -6), addDays(today, -6));
    expect(getStatistics).toHaveBeenCalledWith(addDays(today, 7), addDays(today, 7));
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(14);
    expect(rows[6]).toHaveTextContent(/\(Today\)4$/);
    expect(rows[0]).toHaveTextContent(/1$/);
  });

  it("says so when no day has a reservation", async () => {
    vi.mocked(getStatistics).mockResolvedValue(day(0));
    renderAdmin(<DailyReservations refresh={0} />);

    expect(await screen.findByText("No reservations are taking place in these 14 days.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows the error with a way to try again", async () => {
    vi.mocked(getStatistics).mockImplementation(() => Promise.reject(new ApiError(500, "INTERNAL_ERROR", "x")));
    renderAdmin(<DailyReservations refresh={0} />);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("puts the axis on round steps", () => {
    expect(axis(0)).toEqual([0]);
    expect(axis(3)).toEqual([0, 1, 2, 3]);
    expect(axis(7)).toEqual([0, 2, 4, 6, 8]);
    expect(axis(37)).toEqual([0, 10, 20, 30, 40]);
  });
});

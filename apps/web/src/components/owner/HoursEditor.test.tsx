import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getWeeklyHours, listExceptions, putException, putWeeklyHours } from "@/lib/api/owner";
import { addDays, todayIn } from "@/lib/i18n/format";

import { HoursEditor } from "./HoursEditor";
import { click, renderOwner, submitFormOf, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({
  getWeeklyHours: vi.fn(),
  putWeeklyHours: vi.fn(),
  listExceptions: vi.fn(),
  putException: vi.fn(),
  deleteException: vi.fn(),
}));

const ZONE = "Asia/Phnom_Penh";
const day = (name: string) => screen.getByRole("group", { name });
const opens = (name: string, n = 1) => screen.getByLabelText(`Opens: ${name} ${n}`);
const closes = (name: string, n = 1) => screen.getByLabelText(`Closes: ${name} ${n}`);
const save = () => click("Save weekly hours");

async function renderEditor() {
  renderOwner(<HoursEditor restaurantId="r1" timeZone={ZONE} />);
  await screen.findByRole("button", { name: "Save weekly hours" });
  await screen.findByText("No upcoming exceptions.");
}

describe("opening hours (TC-127)", () => {
  beforeEach(() => {
    vi.mocked(getWeeklyHours).mockResolvedValue({ weekly: [{ day: 1, opens: "11:00", closes: "14:00" }] });
    vi.mocked(listExceptions).mockResolvedValue([]);
    vi.mocked(putWeeklyHours).mockReset().mockImplementation(async (_, weekly) => ({ weekly }));
    vi.mocked(putException).mockReset();
  });

  it("sends the whole week and marks a range that ends the next day", async () => {
    await renderEditor();
    fireEvent.click(within(day("Friday")).getByRole("button", { name: "Add hours: Friday" }));
    type(opens("Friday"), "18:00");
    type(closes("Friday"), "02:00");
    expect(within(day("Friday")).getByText("Closes the next day")).toBeInTheDocument();

    save();
    await waitFor(() =>
      expect(putWeeklyHours).toHaveBeenCalledWith("r1", [
        { day: 1, opens: "11:00", closes: "14:00" },
        { day: 5, opens: "18:00", closes: "02:00" },
      ]),
    );
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("refuses equal and overlapping times without sending anything", async () => {
    await renderEditor();
    type(closes("Monday"), "11:00");
    save();
    expect(await screen.findByText("Opening and closing times must differ.")).toBeInTheDocument();
    expect(opens("Monday")).toHaveAttribute("aria-invalid", "true");
    expect(opens("Monday")).toHaveFocus();

    // Sunday evening running past midnight overlaps Monday morning.
    type(closes("Monday"), "14:00");
    fireEvent.click(within(day("Sunday")).getByRole("button", { name: "Add hours: Sunday" }));
    type(opens("Sunday"), "22:00");
    type(closes("Sunday"), "12:00");
    save();
    expect(await screen.findAllByText("These hours overlap other hours.")).toHaveLength(2);
    expect(putWeeklyHours).not.toHaveBeenCalled();
  });

  it("saves a closed date and a date with hours, and refuses a past date", async () => {
    vi.mocked(putException).mockResolvedValue({ date: "", closed: true, intervals: [], note: null });
    await renderEditor();
    const date = screen.getByLabelText("Date");
    const saveDate = () => click("Save date");

    type(date, addDays(todayIn(ZONE), -1));
    saveDate();
    expect(await screen.findByText("Choose a date from today up to a year ahead.")).toBeInTheDocument();
    expect(putException).not.toHaveBeenCalled();

    const holiday = addDays(todayIn(ZONE), 10);
    type(date, holiday);
    type(screen.getByLabelText("Note (optional)"), "Holiday");
    saveDate();
    await waitFor(() =>
      expect(putException).toHaveBeenLastCalledWith("r1", holiday, { closed: true, intervals: [], note: "Holiday" }),
    );

    await screen.findByRole("button", { name: "Save date" });
    type(date, holiday);
    fireEvent.click(screen.getByLabelText("Closed all day"));
    type(screen.getByLabelText("Opens: Date 1"), "17:00");
    type(screen.getByLabelText("Closes: Date 1"), "01:00");
    submitFormOf(date);
    await waitFor(() =>
      expect(putException).toHaveBeenLastCalledWith("r1", holiday, {
        closed: false,
        intervals: [{ opens: "17:00", closes: "01:00" }],
        note: null,
      }),
    );
  });
});

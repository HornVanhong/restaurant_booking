import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getBookingSettings, putBookingSettings } from "@/lib/api/owner";
import type { BookingSettings } from "@/lib/api/types";

import { BookingRulesForm } from "./BookingRulesForm";
import { click, renderOwner, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({ getBookingSettings: vi.fn(), putBookingSettings: vi.fn() }));

const settings: BookingSettings = {
  slotIntervalMinutes: 30,
  durationMinutes: 90,
  bufferMinutes: 0,
  horizonDays: 60,
  minLeadMinutes: 60,
  partySizeMin: 1,
  partySizeMax: 8,
  customerCancelCutoffMinutes: 120,
};

const field = (label: string) => screen.getByLabelText(label);
const save = () => click("Save");

async function renderForm() {
  renderOwner(<BookingRulesForm restaurantId="r1" />);
  await screen.findByRole("button", { name: "Save" });
}

describe("booking rules (TC-129)", () => {
  beforeEach(() => {
    vi.mocked(getBookingSettings).mockResolvedValue(settings);
    vi.mocked(putBookingSettings).mockReset().mockImplementation(async (_, body) => body);
  });

  it("sends all eight settings", async () => {
    await renderForm();
    type(field("Length of a booking (minutes)"), "120");
    type(field("Time between start times (minutes)"), "15");
    save();
    await waitFor(() =>
      expect(putBookingSettings).toHaveBeenCalledWith("r1", {
        ...settings,
        durationMinutes: 120,
        slotIntervalMinutes: 15,
      }),
    );
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("refuses out-of-range and off-step values", async () => {
    await renderForm();
    type(field("Length of a booking (minutes)"), "100");
    type(field("How far ahead customers can book (days)"), "366");
    type(field("Gap after a booking (minutes)"), "7");
    type(field("Smallest party"), "9");
    save();
    expect(await screen.findByText("Enter a number from 30 to 360 in steps of 15.")).toBeInTheDocument();
    expect(screen.getByText("Enter a number from 1 to 365.")).toBeInTheDocument();
    expect(screen.getByText("Enter a number from 0 to 120 in steps of 5.")).toBeInTheDocument();
    expect(screen.getByText("The largest party can't be smaller than the smallest.")).toBeInTheDocument();
    expect(field("Length of a booking (minutes)")).toHaveFocus();
    expect(putBookingSettings).not.toHaveBeenCalled();
  });
});

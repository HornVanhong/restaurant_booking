import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { click, submitFormOf, type } from "@/components/owner/testKit";
import { moderate, type AdminRestaurant } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import type { RestaurantStatus } from "@/lib/api/types";

import { ReviewActions } from "./ReviewActions";
import { renderAdmin } from "./testKit";

vi.mock("@/lib/api/admin", () => ({ moderate: vi.fn() }));

const onChanged = vi.fn();
const onStale = vi.fn();

const renderActions = (status: RestaurantStatus) =>
  renderAdmin(<ReviewActions id="r1" status={status} onChanged={onChanged} onStale={onStale} />);

const buttons = () => screen.queryAllByRole("button").map((b) => b.textContent);

describe("ReviewActions (TC-166)", () => {
  beforeEach(() => {
    vi.mocked(moderate).mockReset().mockResolvedValue({} as AdminRestaurant);
    onChanged.mockReset();
    onStale.mockReset();
  });

  it.each([
    ["PENDING_REVIEW", ["Approve", "Reject"]],
    ["APPROVED", ["Suspend restaurant"]],
    ["SUSPENDED", ["Reinstate"]],
    ["DRAFT", []],
    ["REJECTED", []],
  ] as const)("offers only the decisions of %s", (status, expected) => {
    renderActions(status);

    expect(buttons()).toEqual(expected);
  });

  it.each([
    ["PENDING_REVIEW", "Reject", "reject", "admin.review.rejected"],
    ["APPROVED", "Suspend restaurant", "suspend", "admin.review.suspended"],
  ] as const)("requires a reason for %s → %s", async (status, button, action, message) => {
    renderActions(status);
    click(button);
    const box = within(screen.getByRole("dialog")).getByRole("textbox");

    submitFormOf(box);
    expect(await screen.findByText("Give a reason of 1 to 500 characters.")).toBeInTheDocument();
    expect(moderate).not.toHaveBeenCalled();

    type(box, "Missing licence");
    submitFormOf(box);
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith({}, message));
    expect(moderate).toHaveBeenCalledWith("r1", action, "Missing licence");
  });

  it("reloads when someone else decided first", async () => {
    vi.mocked(moderate).mockRejectedValue(new ApiError(409, "INVALID_STATUS_TRANSITION", "no"));
    renderActions("PENDING_REVIEW");
    click("Approve");
    submitFormOf(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));

    await waitFor(() => expect(onStale).toHaveBeenCalled());
    expect(onChanged).not.toHaveBeenCalled();
  });
});

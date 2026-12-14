import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { click, submitFormOf, type } from "@/components/owner/testKit";
import { deleteUser, getUser, issuePasswordLink, suspendUser, type UserDetail } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";

import { AccountActions } from "./AccountActions";
import { renderAdmin } from "./testKit";

vi.mock("@/lib/api/admin", () => ({
  deleteUser: vi.fn(),
  getUser: vi.fn(),
  issuePasswordLink: vi.fn(),
  reactivateUser: vi.fn(),
  suspendUser: vi.fn(),
}));

const account: UserDetail = {
  id: "u2",
  email: "owner@example.com",
  displayName: "Sok Dara",
  role: "RESTAURANT_OWNER",
  status: "ACTIVE",
  createdAt: "2026-12-14T00:00:00Z",
  phone: null,
  preferredLocale: "km",
  restaurants: [],
  upcomingReservations: 0,
};

const onChanged = vi.fn();
const onStale = vi.fn();
const onOwnerInUse = vi.fn();

function renderActions(own = false, user = account) {
  renderAdmin(<AccountActions user={user} own={own} onChanged={onChanged} onStale={onStale} onOwnerInUse={onOwnerInUse} />);
}

const dialog = () => screen.getByRole("dialog");

describe("AccountActions (TC-165)", () => {
  beforeEach(() => {
    vi.mocked(suspendUser).mockReset().mockResolvedValue({ ...account, status: "SUSPENDED" });
    vi.mocked(issuePasswordLink)
      .mockReset()
      .mockResolvedValue({ resetToken: "tok123", expiresAt: "2026-12-15T03:00:00Z" });
    onChanged.mockReset();
    onStale.mockReset();
    onOwnerInUse.mockReset();
    vi.mocked(deleteUser).mockReset().mockResolvedValue(undefined);
    vi.mocked(getUser).mockReset().mockResolvedValue({ ...account, status: "DELETED" });
  });

  it("requires a reason to suspend and warns that restaurants stay public", async () => {
    renderActions();
    click("Suspend account");
    expect(dialog()).toHaveTextContent("does not suspend its restaurants");

    submitFormOf(within(dialog()).getByRole("textbox"));
    expect(await within(dialog()).findByText("Give a reason of 1 to 500 characters.")).toBeInTheDocument();
    expect(suspendUser).not.toHaveBeenCalled();

    type(within(dialog()).getByRole("textbox"), " Abuse ");
    submitFormOf(within(dialog()).getByRole("textbox"));
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(expect.anything(), "admin.users.suspended"));
    expect(suspendUser).toHaveBeenCalledWith("u2", "Abuse");
  });

  it("offers no suspension of your own account", () => {
    renderActions(true);

    expect(screen.queryByRole("button", { name: "Suspend account" })).not.toBeInTheDocument();
    expect(screen.getByText("This is your own account. You can't suspend it.")).toBeInTheDocument();
  });

  it("shows a new link with the token in the fragment and copies it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    renderActions();

    click("Create password link");
    submitFormOf(within(dialog()).getByRole("button", { name: "Create password link" }));

    const link = await screen.findByLabelText("Link");
    const url = `${window.location.origin}/km/reset-password#token=tok123`;
    expect(link).toHaveValue(url);
    click("Copy link");
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it("offers only reactivation for a suspended account", () => {
    renderActions(false, { ...account, status: "SUSPENDED" });

    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Reactivate account", "Delete account"]);
  });

  it("reports a change made elsewhere", async () => {
    vi.mocked(suspendUser).mockRejectedValue(new ApiError(409, "INVALID_STATUS_TRANSITION", "no"));
    renderActions();
    click("Suspend account");
    type(within(dialog()).getByRole("textbox"), "x");
    submitFormOf(within(dialog()).getByRole("textbox"));

    await waitFor(() => expect(onStale).toHaveBeenCalled());
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("deletes only after a confirmation that says it cannot be undone (TC-203)", async () => {
    renderActions();
    click("Delete account");
    expect(dialog()).toHaveTextContent("This can't be undone.");
    expect(deleteUser).not.toHaveBeenCalled();

    submitFormOf(within(dialog()).getByRole("button", { name: "Delete account" }));

    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(expect.anything(), "admin.users.deleted"));
    expect(deleteUser).toHaveBeenCalledWith("u2");
  });

  it("says why an owner still in use was not deleted", async () => {
    vi.mocked(deleteUser).mockRejectedValue(new ApiError(409, "INVALID_STATUS_TRANSITION", "no"));
    renderActions();
    click("Delete account");
    submitFormOf(within(dialog()).getByRole("button", { name: "Delete account" }));

    await waitFor(() => expect(onOwnerInUse).toHaveBeenCalled());
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("offers nothing for a deleted account", () => {
    renderActions(false, { ...account, status: "DELETED" });

    expect(screen.queryAllByRole("button")).toEqual([]);
  });
});

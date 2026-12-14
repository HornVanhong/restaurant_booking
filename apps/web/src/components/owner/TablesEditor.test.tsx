import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { createTable, deleteTable, listTables, updateTable } from "@/lib/api/owner";
import type { DiningTable } from "@/lib/api/types";

import { TablesEditor } from "./TablesEditor";
import { click, renderOwner, submitFormOf, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({
  listTables: vi.fn(),
  createTable: vi.fn(),
  updateTable: vi.fn(),
  deleteTable: vi.fn(),
}));

const table: DiningTable = { id: "t1", label: "A1", minCapacity: 1, capacity: 4, area: null, active: true };
const conflict = (code: string) => new ApiError(409, code, "conflict");

async function renderEditor() {
  renderOwner(<TablesEditor restaurantId="r1" />);
  await screen.findByRole("heading", { name: "Table A1" });
}

function fill(label: string, min: string, capacity: string) {
  type(screen.getByLabelText("Table name or number"), label);
  type(screen.getByLabelText("Smallest party"), min);
  type(screen.getByLabelText("Seats"), capacity);
  submitFormOf(screen.getByLabelText("Seats"));
}

describe("tables (TC-128)", () => {
  beforeEach(() => {
    vi.mocked(listTables).mockResolvedValue([table]);
    vi.mocked(createTable).mockReset();
    vi.mocked(updateTable).mockReset().mockResolvedValue({ ...table, active: false });
    vi.mocked(deleteTable).mockReset();
  });

  it("shows field errors and sends nothing for bad values", async () => {
    await renderEditor();
    fill("", "6", "4");
    expect(await screen.findByText("Use 1 to 20 characters.")).toBeInTheDocument();
    expect(screen.getByText("Enter a number from 1 up to the number of seats.")).toBeInTheDocument();
    fill("B2", "1", "51");
    expect(await screen.findByText("Enter a number from 1 to 50.")).toBeInTheDocument();
    expect(createTable).not.toHaveBeenCalled();
  });

  it("puts a taken label on the label field", async () => {
    vi.mocked(createTable).mockRejectedValue(conflict("TABLE_LABEL_TAKEN"));
    await renderEditor();
    fill("A1", "2", "4");
    expect(await screen.findByText("Another table already has this name.")).toBeInTheDocument();
    expect(screen.getByLabelText("Table name or number")).toHaveAttribute("aria-invalid", "true");
    expect(createTable).toHaveBeenCalledWith("r1", { label: "A1", minCapacity: 2, capacity: 4, area: null });
  });

  it("offers to deactivate a table that has reservations", async () => {
    vi.mocked(deleteTable).mockRejectedValue(conflict("TABLE_IN_USE"));
    await renderEditor();
    click("Delete: Table A1");
    submitFormOf(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText(/This table has reservations/)).toBeInTheDocument();

    click("Deactivate: Table A1");
    const dialog = screen.getByRole("dialog", { name: "Deactivate this table?" });
    expect(dialog).toHaveTextContent("Existing reservations on it stay.");
    submitFormOf(within(dialog).getByRole("button", { name: "Deactivate" }));
    await waitFor(() => expect(updateTable).toHaveBeenCalledWith("r1", "t1", { active: false }));
    expect(await screen.findByText("Table deactivated.")).toBeInTheDocument();
  });
});

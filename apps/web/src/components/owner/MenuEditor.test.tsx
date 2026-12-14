import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createItem, getOwnerMenu } from "@/lib/api/owner";
import type { OwnerMenuSection } from "@/lib/api/types";

import { MenuEditor } from "./MenuEditor";
import { click, renderOwner, submitFormOf, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({
  getOwnerMenu: vi.fn(),
  createSection: vi.fn(),
  updateSection: vi.fn(),
  deleteSection: vi.fn(),
  reorderSections: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  reorderItems: vi.fn(),
}));

const section: OwnerMenuSection = {
  id: "s1",
  name: "Mains",
  description: null,
  position: 0,
  visible: true,
  items: [],
};

async function openDishForm() {
  renderOwner(<MenuEditor restaurantId="r1" />);
  await screen.findByRole("heading", { name: "Mains" });
  click("Add dish: Mains");
  type(screen.getByLabelText("Dish name"), "Amok");
  return screen.getByLabelText("Price (USD)");
}

describe("menu prices (TC-130)", () => {
  beforeEach(() => {
    vi.mocked(getOwnerMenu).mockResolvedValue({ sections: [section] });
    vi.mocked(createItem).mockReset();
  });

  it("sends 8.5 as the USD string 8.50", async () => {
    const price = await openDishForm();
    type(price, "8.5");
    submitFormOf(price);
    await waitFor(() =>
      expect(createItem).toHaveBeenCalledWith("r1", "s1", {
        name: "Amok",
        description: null,
        price: { amount: "8.50", currency: "USD" },
      }),
    );
  });

  it.each(["12.505", "-1", "abc"])("refuses %s as a price", async (value) => {
    const price = await openDishForm();
    type(price, value);
    submitFormOf(price);
    const form = price.closest("form")!;
    expect(
      await within(form).findByText("Enter a price such as 8.50, with at most 2 decimals."),
    ).toBeInTheDocument();
    expect(price).toHaveAttribute("aria-invalid", "true");
    expect(createItem).not.toHaveBeenCalled();
  });
});

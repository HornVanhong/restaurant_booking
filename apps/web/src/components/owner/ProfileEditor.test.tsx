import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { listCuisines, updateRestaurant } from "@/lib/api/owner";
import type { OwnerRestaurant } from "@/lib/api/types";

import { ProfileEditor } from "./ProfileEditor";
import { click, renderOwner, type } from "./testKit";

vi.mock("@/lib/api/owner", () => ({ listCuisines: vi.fn(), updateRestaurant: vi.fn() }));

const restaurant: OwnerRestaurant = {
  id: "r1",
  slug: "bistro",
  name: "Bistro",
  status: "APPROVED",
  statusReason: null,
  description: "Old description",
  phone: "+85512345678",
  website: null,
  priceLevel: 2,
  timeZone: "Asia/Phnom_Penh",
  address: {
    line: "1 Street",
    locality: null,
    province: { code: "KH-12", name: "Phnom Penh" },
    latitude: null,
    longitude: null,
  },
  cuisines: [],
  createdAt: "2026-12-14T00:00:00Z",
  updatedAt: "2026-12-14T00:00:00Z",
};

const onSaved = vi.fn();
const onReload = vi.fn();
const field = (label: string) => screen.getByLabelText(label);
const save = () => click("Save");

async function renderEditor() {
  renderOwner(<ProfileEditor restaurant={restaurant} onSaved={onSaved} onReload={onReload} />);
  await screen.findByRole("button", { name: "Save" });
}

describe("restaurant profile (TC-134)", () => {
  beforeEach(() => {
    vi.mocked(listCuisines).mockResolvedValue([]);
    vi.mocked(updateRestaurant).mockReset().mockResolvedValue(restaurant);
    onSaved.mockReset();
    onReload.mockReset();
  });

  it("sends only what changed, and a cleared field as null", async () => {
    await renderEditor();
    type(field("Restaurant name"), "Bistro Phnom Penh");
    type(field("Description"), "");
    save();
    await waitFor(() =>
      expect(updateRestaurant).toHaveBeenCalledWith("r1", { name: "Bistro Phnom Penh", description: null }),
    );
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("shows a server field error on its input and keeps what was typed", async () => {
    vi.mocked(updateRestaurant).mockRejectedValue(
      new ApiError(400, "VALIDATION_FAILED", "invalid", [{ field: "phone", message: "bad" }]),
    );
    await renderEditor();
    type(field("Phone"), "+85599999999");
    save();
    expect(await screen.findByText("Use 8 to 20 digits, for example +85512345678.")).toBeInTheDocument();
    expect(field("Phone")).toHaveValue("+85599999999");
    expect(field("Phone")).toHaveFocus();
  });

  it.each([
    ["TIME_ZONE_LOCKED", "The time zone can't change while there are upcoming reservations.", 0],
    ["CONCURRENT_MODIFICATION", /changed somewhere else at the same time/, 1],
  ])("explains %s and keeps the typed input", async (code, message, reloads) => {
    vi.mocked(updateRestaurant).mockRejectedValue(new ApiError(409, code, "conflict"));
    await renderEditor();
    type(field("Restaurant name"), "New name");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(field("Restaurant name")).toHaveValue("New name");
    expect(onReload).toHaveBeenCalledTimes(reloads);
  });

  it("refuses bad values before sending", async () => {
    await renderEditor();
    type(field("Phone"), "12ab");
    type(field("Latitude"), "11.5");
    save();
    expect(await screen.findByText(/^Use 8 to 20 digits/)).toBeInTheDocument();
    expect(screen.getByText(/^Give both, with at most 6 decimals/)).toBeInTheDocument();
    expect(updateRestaurant).not.toHaveBeenCalled();
  });
});

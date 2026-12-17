import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { listRestaurants } from "@/lib/api/owner";
import type { OwnerRestaurantSummary } from "@/lib/api/types";

import { RestaurantList } from "./RestaurantList";
import { renderOwner } from "./testKit";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/en/owner",
}));
vi.mock("@/lib/api/owner", () => ({ listRestaurants: vi.fn() }));

const base: OwnerRestaurantSummary = {
  id: "r1",
  slug: "juju",
  name: "Juju Kitchen",
  status: "DRAFT",
  statusReason: null,
  createdAt: "2026-12-01T03:00:00Z",
  updatedAt: "2026-12-10T03:00:00Z",
};
const make = (over: Partial<OwnerRestaurantSummary>) => ({ ...base, ...over });
const card = (name: string) => screen.getByRole("link", { name }).closest("li")!;

describe("owner restaurant list (TC-135)", () => {
  beforeEach(() => {
    vi.mocked(listRestaurants).mockReset();
  });

  it("shows the heading, the count and one add link once there are restaurants", async () => {
    vi.mocked(listRestaurants).mockResolvedValue([base, make({ id: "r2", name: "Pho Place" })]);
    renderOwner(<RestaurantList />);
    expect(await screen.findByRole("heading", { level: 1, name: "My restaurants" })).toBeInTheDocument();
    expect(screen.getByText("2 restaurants")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add restaurant" })).toHaveAttribute("href", "/en/owner/restaurants/new");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("counts the restaurants by status, only for statuses that are present", async () => {
    vi.mocked(listRestaurants).mockResolvedValue([
      make({ status: "APPROVED" }),
      make({ id: "r2", status: "APPROVED" }),
      make({ id: "r3", status: "DRAFT" }),
    ]);
    renderOwner(<RestaurantList />);
    const summary = await screen.findByRole("group", { name: "Restaurants by status" });
    expect(summary).toHaveTextContent("Published2");
    expect(summary).toHaveTextContent("Draft1");
    expect(summary).not.toHaveTextContent("Suspended");
  });

  it("gives each card one link named after the restaurant, its status, hint and update day", async () => {
    vi.mocked(listRestaurants).mockResolvedValue([base]);
    renderOwner(<RestaurantList />);
    const item = within(await screen.findByRole("listitem"));
    expect(item.getAllByRole("link")).toHaveLength(1);
    expect(item.getByRole("link", { name: "Juju Kitchen" })).toHaveAttribute("href", "/en/owner/restaurants/r1");
    expect(item.getByText("Draft")).toBeInTheDocument();
    expect(
      item.getByText("Only you can see this restaurant. Submit it when the profile is complete."),
    ).toBeInTheDocument();
    expect(item.getByText("Updated 10 Dec 2026")).toBeInTheDocument();
    expect(item.getByText("JK")).toBeInTheDocument();
  });

  it("links to the public page only for a published restaurant", async () => {
    vi.mocked(listRestaurants).mockResolvedValue([make({ status: "APPROVED" }), make({ id: "r2", name: "Pho Place" })]);
    renderOwner(<RestaurantList />);
    await screen.findByRole("link", { name: "Pho Place" });
    expect(within(card("Juju Kitchen")).getByRole("link", { name: "View public page" })).toHaveAttribute(
      "href",
      "/en/restaurants/juju",
    );
    expect(within(card("Pho Place")).queryByRole("link", { name: "View public page" })).toBeNull();
  });

  it("shows the review reason for a rejected or suspended restaurant, without an alert", async () => {
    vi.mocked(listRestaurants).mockResolvedValue([
      make({ status: "REJECTED", statusReason: "Add photos" }),
      make({ id: "r2", name: "Pho Place", status: "SUSPENDED", statusReason: "Hygiene check" }),
      make({ id: "r3", name: "Noodle Bar", status: "DRAFT", statusReason: "Old reason" }),
    ]);
    renderOwner(<RestaurantList />);
    await screen.findByText("Add photos");
    expect(screen.getByText("Hygiene check")).toBeInTheDocument();
    expect(screen.queryByText("Old reason")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("invites the first restaurant, with a single add link", async () => {
    vi.mocked(listRestaurants).mockResolvedValue([]);
    renderOwner(<RestaurantList />);
    expect(await screen.findByText("You have no restaurants yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first restaurant" })).toHaveAttribute(
      "href",
      "/en/owner/restaurants/new",
    );
    expect(screen.queryByRole("link", { name: "Add restaurant" })).toBeNull();
    expect(screen.queryByText(/restaurants$/, { selector: "span" })).toBeNull();
  });

  it("shows placeholders, not the empty state, while loading", () => {
    vi.mocked(listRestaurants).mockReturnValue(new Promise(() => {}));
    renderOwner(<RestaurantList />);
    expect(screen.getByText("Loading…").closest("[aria-busy]")).toBeInTheDocument();
    expect(screen.queryByText("You have no restaurants yet.")).toBeNull();
  });

  it("shows the error when the list cannot be read", async () => {
    vi.mocked(listRestaurants).mockRejectedValue(new ApiError(500, "INTERNAL", "boom"));
    renderOwner(<RestaurantList />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});

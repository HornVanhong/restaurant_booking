import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { getAnalytics, listImages, listRestaurantReservations, submitRestaurant } from "@/lib/api/owner";
import type { Analytics, OwnerImage, OwnerRestaurant, RestaurantStatus } from "@/lib/api/types";

import { Overview } from "./Overview";
import { renderOwner } from "./testKit";
import type { Setup } from "./RestaurantShell";

vi.mock("next/navigation", () => ({ usePathname: () => "/en/owner/restaurants/r1" }));
vi.mock("@/lib/api/owner", () => ({
  getAnalytics: vi.fn(),
  listImages: vi.fn(),
  listRestaurantReservations: vi.fn(),
  submitRestaurant: vi.fn(),
}));

const context: { setup: Setup | null; setupError: string | null; reloadSetup: () => void } = {
  setup: null,
  setupError: null,
  reloadSetup: vi.fn(),
};
vi.mock("./RestaurantShell", () => ({ useRestaurant: () => context }));

const full: OwnerRestaurant = {
  id: "r1",
  slug: "bistro",
  name: "Bistro Sok",
  status: "DRAFT",
  statusReason: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  description: null,
  phone: "+85512345678",
  website: null,
  priceLevel: 2,
  timeZone: "Asia/Phnom_Penh",
  address: {
    line: "12 Street 240",
    locality: "Daun Penh",
    province: { code: "KH-12", name: "Phnom Penh" },
    latitude: null,
    longitude: null,
  },
  cuisines: [{ id: "c1", slug: "khmer", nameEn: "Khmer", nameKm: "ខ្មែរ" }],
};
const empty: OwnerRestaurant = {
  ...full,
  phone: null,
  address: { ...full.address, line: null, locality: null, province: null },
  cuisines: [],
};
const cover: OwnerImage = { id: "i1", url: "/api/v1/images/i1", altText: "Dining room", position: 0, cover: true };

const figures = (confirmed: number, completed: number, covers: number) =>
  ({
    totals: { covers },
    byStatus: { CONFIRMED: { reservations: confirmed }, COMPLETED: { reservations: completed } },
  }) as unknown as Analytics;

function show(restaurant: OwnerRestaurant, status: RestaurantStatus = restaurant.status, onChanged = vi.fn()) {
  renderOwner(<Overview restaurant={{ ...restaurant, status }} onChanged={onChanged} onReload={vi.fn()} />);
  return onChanged;
}

const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li")!;

describe("owner overview (TC-135, TC-137)", () => {
  beforeEach(() => {
    context.setup = { hours: false, table: false };
    context.setupError = null;
    vi.mocked(getAnalytics)
      .mockReset()
      .mockResolvedValue(figures(0, 0, 0));
    vi.mocked(listRestaurantReservations)
      .mockReset()
      .mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    vi.mocked(listImages).mockReset().mockResolvedValue([]);
    vi.mocked(submitRestaurant).mockReset();
  });

  it("counts the steps from the restaurant's data and marks the first open one as next", async () => {
    show(empty);
    expect(screen.getByText("0 of 4 steps complete", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    const basic = step("Basic information");
    expect(within(basic).getByText("Next up")).toBeInTheDocument();
    expect(within(basic).getByText("Phone number").nextElementSibling).toHaveTextContent("Missing");
    expect(within(basic).getByRole("link", { name: "Set up: Basic information" })).toHaveAttribute(
      "href",
      "/en/owner/restaurants/r1/profile",
    );
    expect(within(step("Weekly opening hours")).queryByText("Next up")).toBeNull();
    expect(screen.getAllByRole("link", { name: /^Set up/ })).toHaveLength(3);
    await screen.findByText("Reservations will appear here once your restaurant can take bookings.");
  });

  it("does not call the basic step done while one of its four parts is missing", () => {
    show({ ...full, phone: null });
    const basic = step("Basic information");
    expect(within(basic).getByText("Phone number").nextElementSibling).toHaveTextContent("Missing");
    expect(within(basic).getByText("Street address").nextElementSibling).toHaveTextContent("Done");
    expect(screen.getByText("0 of 4 steps complete", { selector: "p" })).toBeInTheDocument();
  });

  it("moves the next-step mark on as steps are done, and links to hours and tables", () => {
    context.setup = { hours: true, table: false };
    show(full);
    expect(screen.getByText("2 of 4 steps complete", { selector: "p" })).toBeInTheDocument();
    expect(within(step("At least one active table")).getByText("Next up")).toBeInTheDocument();
    expect(within(step("At least one active table")).getByText("Required before guests can book")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set up: At least one active table" })).toHaveAttribute(
      "href",
      "/en/owner/restaurants/r1/tables",
    );
    expect(within(step("Weekly opening hours")).queryByRole("link")).toBeNull();
  });

  it("says nothing about hours and tables while they are unknown, and offers a retry when they cannot be read", () => {
    context.setup = null;
    const view = renderOwner(<Overview restaurant={full} onChanged={vi.fn()} onReload={vi.fn()} />);
    expect(screen.queryByText("Missing")).toBeNull();
    expect(screen.queryByText(/steps complete/)).toBeNull();
    view.unmount();

    context.setupError = "common.tryAgain";
    show(full);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(context.reloadSetup).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Missing")).toBeNull();
  });

  it("keeps Submit for review answering when the listing is incomplete, so the server's reasons show", async () => {
    vi.mocked(submitRestaurant).mockRejectedValue(new ApiError(422, "PROFILE_INCOMPLETE", "incomplete"));
    show(empty);
    const button = screen.getByRole("button", { name: "Submit for review" });
    expect(button).not.toBeDisabled();
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button).toHaveAccessibleDescription("Add your profile details and opening hours to submit.");
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("missing some details");
  });

  it("warns, but still allows submitting, when profile and hours are done and there is no table", async () => {
    context.setup = { hours: true, table: false };
    const onChanged = show(full);
    const button = screen.getByRole("button", { name: "Submit for review" });
    expect(button).toHaveAccessibleDescription("You won't receive bookings until you add a table.");
    expect(screen.queryByText("Add your profile details and opening hours to submit.")).toBeNull();
    vi.mocked(submitRestaurant).mockResolvedValue({ ...full, status: "PENDING_REVIEW" });
    fireEvent.click(button);
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith({ ...full, status: "PENDING_REVIEW" }));
    expect(submitRestaurant).toHaveBeenCalledWith("r1");
  });

  it("shows no warning at all when everything but the submission is done", () => {
    context.setup = { hours: true, table: true };
    show(full);
    expect(screen.getByText("3 of 4 steps complete", { selector: "p" })).toBeInTheDocument();
    expect(within(step("Submit for review")).getByText("Next up")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit for review" })).not.toHaveAccessibleDescription();
  });

  it("lets a rejected restaurant fix things and submit again", () => {
    context.setup = { hours: true, table: true };
    show({ ...full, statusReason: "Add photos" }, "REJECTED");
    expect(screen.getByText("Fix what the review asked for, then submit again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit for review" })).toBeInTheDocument();
  });

  it("shows a review state, not a checklist, while the restaurant waits for review", () => {
    context.setup = { hours: true, table: false };
    show(full, "PENDING_REVIEW");
    expect(screen.getByRole("heading", { name: "Your restaurant is in review" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit for review" })).toBeNull();
    expect(screen.queryByText(/steps complete/)).toBeNull();
    expect(screen.getByText("You won't receive bookings until you add a table.")).toBeInTheDocument();
  });

  it("puts the day first for a published restaurant, with a reminder only when bookings are not possible yet", async () => {
    context.setup = { hours: true, table: true };
    const view = renderOwner(
      <Overview restaurant={{ ...full, status: "APPROVED" }} onChanged={vi.fn()} onReload={vi.fn()} />,
    );
    expect(screen.queryByText(/steps complete/)).toBeNull();
    expect(screen.queryByText("Needed to take bookings")).toBeNull();
    await screen.findByText("No confirmed reservations today.");
    view.unmount();

    context.setup = { hours: true, table: false };
    show(full, "APPROVED");
    expect(screen.getByText("Needed to take bookings")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "At least one active table" })).toHaveAttribute(
      "href",
      "/en/owner/restaurants/r1/tables",
    );
    expect(screen.queryByRole("link", { name: "Weekly opening hours" })).toBeNull();
  });

  it("shows today's real figures and the confirmed bookings", async () => {
    context.setup = { hours: true, table: true };
    vi.mocked(getAnalytics).mockResolvedValue(figures(1, 2, 9));
    vi.mocked(listRestaurantReservations).mockResolvedValue({
      items: [
        {
          id: "b1",
          startsAt: "2026-12-17T11:00:00Z",
          partySize: 4,
          table: { label: "T1" },
          guest: { name: "Dara Sok" },
        },
      ] as never,
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    });
    show(full, "APPROVED");
    expect(await screen.findByText("3 reservations")).toBeInTheDocument();
    expect(screen.getByText("9 guests")).toBeInTheDocument();
    expect(screen.getByText("1 confirmed")).toBeInTheDocument();
    expect(screen.getByText("Dara Sok")).toBeInTheDocument();
    expect(screen.getByText("18:00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All reservations" })).toHaveAttribute(
      "href",
      "/en/owner/restaurants/r1/reservations",
    );
    expect(getAnalytics).toHaveBeenCalledTimes(1);
  });

  it("previews the listing with the cover photo, cuisines and place, and links to the photos", async () => {
    vi.mocked(listImages).mockResolvedValue([cover]);
    show(full, "APPROVED");
    const photo = await screen.findByRole("img", { name: "Dining room" });
    expect(photo).toHaveAttribute("src", "/api/v1/images/i1");
    const preview = screen.getByRole("heading", { name: "How guests will see your restaurant" }).closest("section")!;
    expect(within(preview).getByText("Bistro Sok", { exact: false })).toHaveTextContent("Preview: Bistro Sok");
    expect(within(preview).getByText("Khmer")).toBeInTheDocument();
    expect(within(preview).getByText(/Daun Penh, Phnom Penh/)).toBeInTheDocument();
    expect(within(preview).getByRole("link", { name: "Add photos" })).toHaveAttribute(
      "href",
      "/en/owner/restaurants/r1/photos",
    );
    expect(within(preview).queryByText(/Customers see it once/)).toBeNull();
  });

  it("falls back to a placeholder, and says so, when there is no photo or nothing is set", async () => {
    show(empty, "DRAFT");
    expect(await screen.findByText("No cover photo yet")).toBeInTheDocument();
    expect(screen.getByText("Cuisine not set")).toBeInTheDocument();
    expect(screen.getByText("Location not set")).toBeInTheDocument();
    expect(screen.getByText("A preview of your listing. Customers see it once it is published.")).toBeInTheDocument();
  });

  it("keeps the preview on the placeholder when the photos cannot be read", async () => {
    vi.mocked(listImages).mockRejectedValue(new ApiError(500, "INTERNAL", "boom"));
    show(full, "APPROVED");
    expect(await screen.findByText("No cover photo yet")).toBeInTheDocument();
  });
});

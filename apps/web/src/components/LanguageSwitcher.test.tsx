import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authValue, testUser, WithAuth } from "@/test/auth";

import { LanguageSwitcher } from "./LanguageSwitcher";

const loadPage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/navigation", () => ({ loadPage }));
// While `pending` is set, reading the query suspends, as it does before the URL is known in a prerendered page.
const url = vi.hoisted(() => ({ pending: null as Promise<void> | null }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/en/restaurants",
  useSearchParams: () => {
    if (url.pending) throw url.pending;
    return new URLSearchParams("q=x");
  },
}));

const khmer = () => screen.getByRole("link", { name: "ខ្មែរ" });

function renderSwitcher(value = authValue()) {
  render(
    <WithAuth value={value}>
      <LanguageSwitcher />
    </WithAuth>,
  );
}

describe("LanguageSwitcher (TC-107)", () => {
  beforeEach(() => {
    loadPage.mockReset();
    url.pending = null;
    document.cookie = "rb_locale=; Max-Age=0; Path=/";
  });

  it("links to the same page in the other language and marks the current one", () => {
    renderSwitcher();

    expect(khmer()).toHaveAttribute("href", "/km/restaurants?q=x");
    expect(khmer()).toHaveAttribute("hreflang", "km");
    expect(khmer()).toHaveAttribute("lang", "km");
    expect(screen.getByRole("link", { name: "English" })).toHaveAttribute("aria-current", "true");
    expect(khmer()).not.toHaveAttribute("aria-current");
  });

  it("remembers the choice in the language cookie", () => {
    renderSwitcher();

    fireEvent.click(khmer());

    expect(document.cookie).toContain("rb_locale=km");
  });

  it.each([
    ["succeeds", vi.fn().mockResolvedValue(testUser({ preferredLocale: "km" }))],
    ["fails", vi.fn().mockRejectedValue(new Error("down"))],
  ])("saves the preference of a signed-in user and navigates when saving %s", async (_, updateProfile) => {
    renderSwitcher(authValue({ status: "authenticated", user: testUser(), updateProfile }));

    fireEvent.click(khmer());

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/km/restaurants?q=x"));
    expect(updateProfile).toHaveBeenCalledWith({ preferredLocale: "km" });
  });

  it("keeps the same link elements when the path becomes known (BUG-005)", async () => {
    let resolve = () => {};
    url.pending = new Promise<void>((r) => (resolve = r));
    renderSwitcher();
    const before = khmer();
    expect(before).toHaveAttribute("href", "?lang=km");

    url.pending = null;
    await act(async () => resolve());

    // A press and release on the same element: replacing it in between would lose the click.
    expect(khmer()).toBe(before);
    expect(before).toHaveAttribute("href", "/km/restaurants?q=x");
  });
});

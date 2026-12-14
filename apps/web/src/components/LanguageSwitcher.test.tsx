import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authValue, testUser, WithAuth } from "@/test/auth";

import { LanguageSwitcher } from "./LanguageSwitcher";

const loadPage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/navigation", () => ({ loadPage }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/en/restaurants",
  useSearchParams: () => new URLSearchParams("q=x"),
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
});

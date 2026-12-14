import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authValue, testUser, WithAuth } from "@/test/auth";

import { RequireRole } from "./RequireRole";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/en/owner",
}));

describe("RequireRole (TC-032)", () => {
  beforeEach(() => replace.mockReset());

  it("redirects anonymous visitors to sign in with a return path", () => {
    render(
      <WithAuth value={authValue({ status: "anonymous" })}>
        <RequireRole roles={["RESTAURANT_OWNER"]}>secret</RequireRole>
      </WithAuth>,
    );

    expect(replace).toHaveBeenCalledWith("/en/login?next=%2Fen%2Fowner");
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
  });

  it("does not redirect to sign-in right after an explicit sign-out", () => {
    render(
      <WithAuth value={authValue({ status: "anonymous", signingOut: true })}>
        <RequireRole>secret</RequireRole>
      </WithAuth>,
    );

    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
  });

  it("shows a loading state while the session is restored", () => {
    render(
      <WithAuth value={authValue({ status: "loading" })}>
        <RequireRole>secret</RequireRole>
      </WithAuth>,
    );

    expect(screen.getByText("Loading…")).toHaveAttribute("aria-busy", "true");
    expect(replace).not.toHaveBeenCalled();
  });

  it("denies a signed-in user with the wrong role", () => {
    render(
      <WithAuth value={authValue({ status: "authenticated", user: testUser({ role: "CUSTOMER" }) })}>
        <RequireRole roles={["ADMIN"]}>secret</RequireRole>
      </WithAuth>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("You don’t have access to this page");
    expect(screen.getByRole("link", { name: "Go to your account" })).toHaveAttribute("href", "/en/account");
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
  });

  it("renders children for an allowed role", () => {
    render(
      <WithAuth value={authValue({ status: "authenticated", user: testUser({ role: "RESTAURANT_OWNER" }) })}>
        <RequireRole roles={["RESTAURANT_OWNER"]}>secret</RequireRole>
      </WithAuth>,
    );

    expect(screen.getByText("secret")).toBeInTheDocument();
  });
});

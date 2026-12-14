import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { authValue, testUser, WithAuth } from "@/test/auth";

import { LoginForm } from "./LoginForm";

const replace = vi.fn();
let searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => searchParams,
}));

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginForm (TC-033)", () => {
  beforeEach(() => {
    replace.mockReset();
    searchParams = new URLSearchParams();
  });

  it("marks empty fields invalid without calling the API", () => {
    const login = vi.fn();
    render(
      <WithAuth value={authValue({ login })}>
        <LoginForm />
      </WithAuth>,
    );

    fill("", "");

    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter your email address.");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password.");
    expect(login).not.toHaveBeenCalled();
  });

  it("announces a server rejection", async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect."));
    render(
      <WithAuth value={authValue({ login })}>
        <LoginForm />
      </WithAuth>,
    );

    fill("dara@example.com", "wrong password");

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    expect(login).toHaveBeenCalledWith("dara@example.com", "wrong password");
    expect(replace).not.toHaveBeenCalled();
  });

  it("goes to the safe next path, or to the role's home", async () => {
    searchParams = new URLSearchParams("next=%2F%2Fevil.example");
    const login = vi.fn().mockResolvedValue(testUser({ role: "RESTAURANT_OWNER" }));
    render(
      <WithAuth value={authValue({ login })}>
        <LoginForm />
      </WithAuth>,
    );

    fill("dara@example.com", "correct horse battery");

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/en/owner"));
  });
});

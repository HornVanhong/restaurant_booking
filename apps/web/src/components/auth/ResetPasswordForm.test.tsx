import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderAdmin } from "@/components/admin/testKit";
import { click, type } from "@/components/owner/testKit";
import { resetPassword } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";

import { ResetPasswordForm } from "./ResetPasswordForm";

vi.mock("@/lib/api/admin", () => ({ resetPassword: vi.fn() }));

const password = () => screen.getByLabelText("New password");
const again = () => screen.getByLabelText("New password again");

describe("ResetPasswordForm (TC-168)", () => {
  beforeEach(() => {
    vi.mocked(resetPassword).mockReset().mockResolvedValue(undefined);
    window.history.replaceState(null, "", "/en/reset-password#token=tok123");
  });
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("removes the code from the address and sends it only in the body", async () => {
    renderAdmin(<ResetPasswordForm />);
    await screen.findByLabelText("New password");
    expect(window.location.href).not.toContain("tok123");

    type(password(), "a long passphrase");
    type(again(), "a long passphrase");
    click("Set password");

    expect(await screen.findByText("Your password is set. Sign in with it.")).toBeInTheDocument();
    expect(resetPassword).toHaveBeenCalledWith("tok123", "a long passphrase");
    expect(screen.getByRole("link", { name: "Go to sign in" })).toHaveAttribute("href", "/en/login");
  });

  it("refuses a weak or mismatched password without a request", async () => {
    renderAdmin(<ResetPasswordForm />);
    await screen.findByLabelText("New password");

    type(password(), "short");
    type(again(), "other");
    click("Set password");

    expect(screen.getByText("Use 10 to 72 characters.")).toBeInTheDocument();
    expect(screen.getByText("The two passwords are not the same.")).toBeInTheDocument();
    expect(password()).toHaveAttribute("aria-invalid", "true");
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("explains a link that no longer works, in the page's language", async () => {
    vi.mocked(resetPassword).mockRejectedValue(new ApiError(400, "RESET_LINK_INVALID", "English from the API"));
    renderAdmin(<ResetPasswordForm />, "km");
    const inputs = await waitFor(() => {
      const found = document.querySelectorAll("input[type=password]");
      expect(found).toHaveLength(2);
      return found;
    });
    for (const input of inputs) type(input, "a long passphrase");
    click("កំណត់ពាក្យសម្ងាត់");

    expect(await screen.findByRole("alert")).toHaveTextContent("តំណនេះលែងប្រើបានហើយ");
    expect(screen.queryByText("English from the API")).not.toBeInTheDocument();
  });

  it("asks for the whole link when there is no code", async () => {
    window.history.replaceState(null, "", "/en/reset-password");
    renderAdmin(<ResetPasswordForm />);

    expect(await screen.findByRole("alert")).toHaveTextContent("has no link code");
  });
});

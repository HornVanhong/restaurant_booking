import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { getMessages } from "@/lib/i18n/catalog";
import { I18nProvider } from "@/lib/i18n/I18nProvider";

import { PasswordField } from "./PasswordField";

describe("PasswordField (CHORE-024)", () => {
  it("hides the password until the toggle is pressed, and says which state it is in", () => {
    render(
      <I18nProvider locale="en" messages={getMessages("en")}>
        <PasswordField label="Password" defaultValue="secret" />
      </I18nProvider>,
    );
    const input = screen.getByLabelText("Password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(input).toHaveAttribute("type", "password");
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggle);
    expect(input).toHaveAttribute("type", "text");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
  });
});

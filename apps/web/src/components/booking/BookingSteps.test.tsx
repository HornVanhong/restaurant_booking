import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { getMessages } from "@/lib/i18n/catalog";
import { I18nProvider } from "@/lib/i18n/I18nProvider";

import { BookingSteps } from "./BookingSteps";

describe("BookingSteps (CHORE-024)", () => {
  it("marks only the current step", () => {
    render(
      <I18nProvider locale="en" messages={getMessages("en")}>
        <BookingSteps current={2} />
      </I18nProvider>,
    );
    const steps = screen.getByRole("list", { name: "Booking steps" });
    const items = steps.querySelectorAll("li");
    expect([...items].map((li) => li.lastElementChild?.textContent)).toEqual(["Choose a time", "Review", "Confirmed"]);
    expect(screen.getByText("Review").closest("li")).toHaveAttribute("aria-current", "step");
    expect(steps.querySelectorAll("[aria-current]")).toHaveLength(1);
  });
});

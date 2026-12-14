import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { authValue, WithAuth } from "@/test/auth";

import ErrorPage from "./error";

describe("localized error page (TC-122)", () => {
  it.each([
    ["en", "Something went wrong.", "Try again"],
    ["km", "មានបញ្ហាកើតឡើង។", undefined],
  ] as const)("shows a retry and no technical detail (%s)", (locale, title, button) => {
    const retry = vi.fn();
    const error = new Error("fetch failed: http://api:8080/api/v1/restaurants at Object.<anonymous>");
    const { container } = render(
      <WithAuth value={authValue()} locale={locale}>
        <ErrorPage error={error} retry={retry} />
      </WithAuth>,
    );

    if (locale === "en") expect(screen.getByRole("heading")).toHaveTextContent(title);
    expect(container.textContent).not.toMatch(/fetch failed|api:8080|anonymous/);
    fireEvent.click(screen.getByRole("button", button ? { name: button } : undefined));
    expect(retry).toHaveBeenCalledOnce();
  });
});

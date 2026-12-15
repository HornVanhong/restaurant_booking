import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getMessages } from "@/lib/i18n/catalog";
import { I18nProvider } from "@/lib/i18n/I18nProvider";

import { HeroSlideshow, SLIDE_MS } from "./HeroSlideshow";

function mockReducedMotion(reduced: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia;
}

const renderShow = () =>
  render(
    <I18nProvider locale="en" messages={getMessages("en")}>
      <HeroSlideshow />
    </I18nProvider>,
  );

const current = () => screen.getAllByRole("button", { current: true })[0];

describe("HeroSlideshow (CHORE-026)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("moves to the next photo on its own and stops when paused (WCAG 2.2.2)", () => {
    mockReducedMotion(false);
    renderShow();
    expect(current()).toHaveAccessibleName("Show background photo 1 of 4");

    act(() => vi.advanceTimersByTime(SLIDE_MS));
    expect(current()).toHaveAccessibleName("Show background photo 2 of 4");

    fireEvent.click(screen.getByRole("button", { name: "Pause the background photos" }));
    act(() => vi.advanceTimersByTime(SLIDE_MS * 3));
    expect(current()).toHaveAccessibleName("Show background photo 2 of 4");
    expect(screen.getByRole("button", { name: "Play the background photos" })).toBeInTheDocument();
  });

  it("starts paused with reduced motion, and a photo can still be chosen", () => {
    mockReducedMotion(true);
    renderShow();
    act(() => vi.advanceTimersByTime(SLIDE_MS * 2));
    expect(current()).toHaveAccessibleName("Show background photo 1 of 4");
    expect(screen.getByRole("button", { name: "Play the background photos" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show background photo 3 of 4" }));
    expect(current()).toHaveAccessibleName("Show background photo 3 of 4");
  });

  it("fetches a photo only when it is next or shown", () => {
    mockReducedMotion(false);
    const playing = renderShow();
    expect(playing.container.querySelectorAll("img")).toHaveLength(2);
    playing.unmount();

    mockReducedMotion(true);
    const { container } = renderShow();
    expect(container.querySelectorAll("img")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Show background photo 2 of 4" }));
    expect(container.querySelectorAll("img")).toHaveLength(3);
  });
});

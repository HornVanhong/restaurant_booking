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

/** The position of the photo on show, counted from 1. */
const shown = (container: HTMLElement) => {
  const images = [...container.querySelectorAll("img")];
  const active = images.find((img) => img.dataset.active === "true")!;
  const order = ["hero-sm", "hero-riverside-sm", "hero-palace-sm", "hero-dinner-sm"];
  return order.indexOf(active.getAttribute("src")!.replace(/^\/images\/|\.jpg$/g, "")) + 1;
};

describe("HeroSlideshow (CHORE-026)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("moves to the next photo on its own and stops when paused (WCAG 2.2.2)", () => {
    mockReducedMotion(false);
    const { container } = renderShow();
    expect(shown(container)).toBe(1);

    act(() => vi.advanceTimersByTime(SLIDE_MS));
    expect(shown(container)).toBe(2);

    fireEvent.click(screen.getByRole("button", { name: "Pause the background photos" }));
    act(() => vi.advanceTimersByTime(SLIDE_MS * 3));
    expect(shown(container)).toBe(2);
    expect(screen.getByRole("button", { name: "Play the background photos" })).toBeInTheDocument();
  });

  it("starts paused with reduced motion, and can still be played", () => {
    mockReducedMotion(true);
    const { container } = renderShow();
    act(() => vi.advanceTimersByTime(SLIDE_MS * 2));
    expect(shown(container)).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: "Play the background photos" }));
    act(() => vi.advanceTimersByTime(SLIDE_MS));
    expect(shown(container)).toBe(2);
  });

  it("fetches only the shown photo, and the next one while playing", () => {
    mockReducedMotion(false);
    const playing = renderShow();
    expect(playing.container.querySelectorAll("img")).toHaveLength(2);
    playing.unmount();

    mockReducedMotion(true);
    const { container } = renderShow();
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });

  it("keeps the pause button out of sight until it has keyboard focus", () => {
    mockReducedMotion(false);
    renderShow();
    const button = screen.getByRole("button", { name: "Pause the background photos" });
    expect(button).toHaveClass("sr-only", "focus:not-sr-only");
  });
});

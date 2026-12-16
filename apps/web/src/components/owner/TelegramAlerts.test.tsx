import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { createTelegramLinkCode, getTelegram, removeTelegramChat } from "@/lib/api/owner";
import type { TelegramChat, TelegramSettings } from "@/lib/api/types";

import { TelegramAlerts } from "./TelegramAlerts";
import { click, renderOwner, submitFormOf } from "./testKit";

vi.mock("@/lib/api/owner", () => ({
  getTelegram: vi.fn(),
  createTelegramLinkCode: vi.fn(),
  removeTelegramChat: vi.fn(),
}));

const ZONE = "Asia/Phnom_Penh";
const chat = (over: Partial<TelegramChat> = {}): TelegramChat => ({
  id: "c1",
  type: "private",
  title: null,
  linkedAt: "2026-12-15T03:00:00Z",
  lastResult: null,
  lastResultAt: null,
  lastError: null,
  ...over,
});
const settings = (over: Partial<TelegramSettings> = {}): TelegramSettings => ({
  enabled: true,
  available: true,
  botUsername: "rb_alert_bot",
  chats: [],
  maxChats: 3,
  ...over,
});

function show(s: TelegramSettings) {
  vi.mocked(getTelegram).mockResolvedValue(s);
  renderOwner(<TelegramAlerts restaurantId="r1" timeZone={ZONE} />);
}

describe("Telegram alerts page (TC-254)", () => {
  beforeEach(() => {
    vi.mocked(getTelegram).mockReset();
    vi.mocked(createTelegramLinkCode).mockReset();
    vi.mocked(removeTelegramChat).mockReset();
  });

  it("says so, and offers nothing, when the platform has no bot", async () => {
    show(settings({ enabled: false, available: false, botUsername: null }));
    expect(await screen.findByText("Telegram alerts are not set up on this platform yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("tells the owner when Telegram can't be reached", async () => {
    show(settings({ available: false }));
    expect(await screen.findByText(/Telegram can't be reached at the moment/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Connect a Telegram chat" })).not.toBeInTheDocument();
    expect(screen.getByText("No chats connected yet.")).toBeInTheDocument();
  });

  it("shows both one-time links, opening in a new tab, with the expiry in the restaurant's zone", async () => {
    show(settings());
    vi.mocked(createTelegramLinkCode).mockResolvedValue({
      privateChatUrl: "https://t.me/rb_alert_bot?start=AAAAAAAAAAAAAAAAAAAAAA",
      groupChatUrl: "https://t.me/rb_alert_bot?startgroup=AAAAAAAAAAAAAAAAAAAAAA",
      expiresAt: "2026-12-16T05:15:00Z",
    });
    await screen.findByText(/Get a Telegram message when a guest books online/);
    click("Connect a Telegram chat");

    // jsdom drops the space before the hidden text when it computes the name.
    const own = await screen.findByRole("link", { name: /^Open in Telegram\s*\(opens in a new tab\)$/ });
    expect(own).toHaveAttribute("href", "https://t.me/rb_alert_bot?start=AAAAAAAAAAAAAAAAAAAAAA");
    expect(own).toHaveAttribute("target", "_blank");
    expect(own).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: /^Add to a group\s*\(opens in a new tab\)$/ })).toHaveAttribute(
      "href",
      "https://t.me/rb_alert_bot?startgroup=AAAAAAAAAAAAAAAAAAAAAA",
    );
    // 05:15 UTC is 12:15 in Phnom Penh.
    expect(screen.getByText("These links work once, until 12:15. Come back to this page afterwards.")).toBeInTheDocument();
    expect(createTelegramLinkCode).toHaveBeenCalledWith("r1");
  });

  it("lists chats with the last result and reloads when the owner comes back to the tab", async () => {
    show(
      settings({
        chats: [
          chat({ lastResult: "SENT", lastResultAt: "2026-12-16T12:00:00Z" }),
          chat({
            id: "c2",
            type: "supergroup",
            title: "Kitchen staff",
            lastResult: "FAILED",
            lastResultAt: "2026-12-16T13:30:00Z",
            lastError: "HTTP 403: Forbidden: bot was kicked from the group chat",
          }),
        ],
      }),
    );
    const list = await screen.findByRole("list");
    const items = within(list).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Private chat");
    expect(items[0]).toHaveTextContent("Last alert delivered");
    expect(items[0]).toHaveTextContent("19:00");
    expect(items[1]).toHaveTextContent("Group: Kitchen staff");
    expect(items[1]).toHaveTextContent("the bot was removed from the chat or blocked.");
    expect(items[1]).not.toHaveTextContent("HTTP 403");

    vi.mocked(getTelegram).mockResolvedValue(settings({ chats: [] }));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await screen.findByText("No chats connected yet.")).toBeInTheDocument();
  });

  it("removes a chat after confirming, and treats one already gone as removed", async () => {
    show(settings({ chats: [chat({ id: "c2", type: "group", title: "Floor" })] }));
    vi.mocked(removeTelegramChat).mockRejectedValue(new ApiError(404, "NOT_FOUND", "gone"));
    await screen.findByText("Group: Floor");
    vi.mocked(getTelegram).mockResolvedValue(settings());

    click(/^Remove/);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Stop sending alerts to this chat?");
    submitFormOf(within(dialog).getByRole("button", { name: "Remove" }));

    expect(await screen.findByText("Chat removed.")).toBeInTheDocument();
    expect(removeTelegramChat).toHaveBeenCalledWith("r1", "c2");
    await waitFor(() => expect(screen.getByText("No chats connected yet.")).toBeInTheDocument());
  });

  it("explains the limit", async () => {
    show(settings({ chats: [chat({ id: "a" }), chat({ id: "b" }), chat({ id: "c" })] }));
    expect(await screen.findByText("At most 3 chats. Remove one to connect another.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Connect a Telegram chat" })).not.toBeInTheDocument();
  });

  it("shows the server's refusal when the list was out of date", async () => {
    show(settings({ chats: [chat()] }));
    vi.mocked(createTelegramLinkCode).mockRejectedValue(new ApiError(409, "TELEGRAM_CHAT_LIMIT", "limit"));
    await screen.findByText("Private chat");
    fireEvent.click(screen.getByRole("button", { name: "Connect a Telegram chat" }));
    expect(
      await screen.findByText("This restaurant already has the most chats allowed. Remove one first."),
    ).toBeInTheDocument();
    // The list is loaded again in an effect after the notice renders.
    await waitFor(() => expect(getTelegram).toHaveBeenCalledTimes(2));
  });
});

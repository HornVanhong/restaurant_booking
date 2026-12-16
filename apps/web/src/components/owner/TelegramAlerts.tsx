"use client";

import { useEffect, useState } from "react";

import { ExternalIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import { createTelegramLinkCode, getTelegram, removeTelegramChat } from "@/lib/api/owner";
import type { TelegramChat, TelegramLinkCode } from "@/lib/api/types";
import { formatDateTime, formatTime } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { ConfirmDialog } from "./ConfirmDialog";
import { Loaded } from "./Loaded";
import { Notice, useNotice } from "./Notice";
import { dangerButtonClass, Named } from "./ui";
import { useResource } from "./useResource";

/** Telegram chats that receive the restaurant's booking alerts (FR-035, SPEC-011 §2.7). Plain and solid. */
export function TelegramAlerts({ restaurantId, timeZone }: { restaurantId: string; timeZone: string }) {
  const { t } = useI18n();
  const settings = useResource(() => getTelegram(restaurantId), restaurantId);
  const { notice, succeed, fail } = useNotice();
  // The links, and how many chats there were when they were made: once a chat is linked they are used up.
  const [code, setCode] = useState<{ links: TelegramLinkCode; chats: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const { reload } = settings;

  // Linking happens in Telegram; coming back to this tab shows the new chat.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  async function connect(chats: number) {
    if (busy) return;
    setBusy(true);
    try {
      setCode({ links: await createTelegramLinkCode(restaurantId), chats });
    } catch (err) {
      fail(errorMessageKey(err), { focus: true });
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Loaded resource={settings}>
      {(s) => {
        if (!s.enabled) return <p>{t("owner.alerts.off")}</p>;
        const full = s.chats.length >= s.maxChats;
        const links = code && code.chats === s.chats.length && !full ? code.links : null;
        return (
          <div className="space-y-6">
            <p className="max-w-prose text-stone-700">{t("owner.alerts.intro")}</p>
            <Notice notice={notice} />
            {!s.available ? (
              <p>{t("owner.alerts.unavailable")}</p>
            ) : full ? (
              <p>{t("owner.alerts.limit", { max: s.maxChats })}</p>
            ) : links ? (
              <section aria-labelledby="telegram-link-title" className={`${cardClass} space-y-3`}>
                <h2 id="telegram-link-title" className="font-semibold">
                  {t("owner.alerts.linkTitle")}
                </h2>
                <ul className="space-y-3">
                  {(
                    [
                      [links.privateChatUrl, "owner.alerts.privateLink", "owner.alerts.privateHint"],
                      [links.groupChatUrl, "owner.alerts.groupLink", "owner.alerts.groupHint"],
                    ] as const
                  ).map(([href, label, hint]) => (
                    <li key={label}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${textLinkClass} flex w-fit items-center gap-1 py-1.5`}
                      >
                        {t(label)}
                        <ExternalIcon className="size-4 shrink-0" />
                        <span className="sr-only"> {t("common.opensInNewTab")}</span>
                      </a>
                      <p className="text-sm text-stone-600">{t(hint)}</p>
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-stone-600">
                  {t("owner.alerts.expires", { time: formatTime(links.expiresAt, timeZone) })}
                </p>
              </section>
            ) : (
              <Button type="button" busy={busy} onClick={() => connect(s.chats.length)}>
                {t("owner.alerts.connect")}
              </Button>
            )}
            <section aria-labelledby="telegram-chats-title" className="space-y-3">
              <h2 id="telegram-chats-title" className="font-semibold">
                {t("owner.alerts.chats")}
              </h2>
              {s.chats.length === 0 ? (
                <p>{t("owner.alerts.none")}</p>
              ) : (
                <ul className="space-y-3">
                  {s.chats.map((chat) => (
                    <ChatRow
                      key={chat.id}
                      chat={chat}
                      timeZone={timeZone}
                      onRemove={async () => {
                        try {
                          await removeTelegramChat(restaurantId, chat.id);
                        } catch (err) {
                          // Already removed elsewhere: the list is out of date, which the reload fixes.
                          if (!(err instanceof ApiError && err.status === 404)) throw err;
                        }
                        return () => {
                          succeed("owner.alerts.removed", { focus: true });
                          reload();
                        };
                      }}
                    />
                  ))}
                </ul>
              )}
            </section>
          </div>
        );
      }}
    </Loaded>
  );
}

function ChatRow({
  chat,
  timeZone,
  onRemove,
}: {
  chat: TelegramChat;
  timeZone: string;
  onRemove: () => Promise<() => void>;
}) {
  const { t, locale } = useI18n();
  const name =
    chat.type === "private"
      ? t("owner.alerts.privateChat")
      : chat.title
        ? t("owner.alerts.groupChat", { title: chat.title })
        : t("owner.alerts.untitledGroup");
  const at = (instant: string) => formatDateTime(instant, timeZone, locale);
  return (
    <li className={`${cardClass} flex flex-wrap items-start justify-between gap-3`}>
      <div className="min-w-0 space-y-1">
        <p className="font-medium break-words">{name}</p>
        <p className="text-sm text-stone-600">{t("owner.alerts.linked", { date: at(chat.linkedAt) })}</p>
        {chat.lastResult === "SENT" && chat.lastResultAt && (
          <p className="text-sm text-stone-700">{t("owner.alerts.delivered", { date: at(chat.lastResultAt) })}</p>
        )}
        {chat.lastResult === "FAILED" && chat.lastResultAt && (
          <p className="text-sm text-red-800">
            {t("owner.alerts.failed", {
              date: at(chat.lastResultAt),
              reason: t(chat.lastError?.startsWith("HTTP 403") ? "owner.alerts.failedBlocked" : "owner.alerts.failedOther"),
            })}
          </p>
        )}
      </div>
      <ConfirmDialog
        trigger={<Named label={t("owner.alerts.remove")} name={name} />}
        triggerClassName={dangerButtonClass}
        title={t("owner.alerts.removeTitle")}
        body={t("owner.alerts.removeBody")}
        confirmLabel={t("owner.alerts.remove")}
        onConfirm={onRemove}
      />
    </li>
  );
}

"use client";

import Link from "next/link";

import { HistoryIcon } from "@/components/icons";
import { Named } from "@/components/owner/ui";
import { textLinkClass } from "@/components/ui/styles";
import type { AuditEvent } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { en } from "@/lib/i18n/messages/en";

import { adminButtonClass, panelClass } from "./ui";

type Action = keyof typeof en.admin.audit.actions;
type Detail = keyof typeof en.admin.audit.detail;

const isAction = (value: string): value is Action => Object.hasOwn(en.admin.audit.actions, value);
const isDetail = (value: string): value is Detail => Object.hasOwn(en.admin.audit.detail, value);

interface Props {
  events: AuditEvent[];
  onActor?: (event: AuditEvent) => void;
  onRestaurant?: (event: AuditEvent) => void;
}

export function AuditTable({ events, onActor, onRestaurant }: Props) {
  const { t, href, locale } = useI18n();

  /** Statuses are shown in words; anything else is shown as it was stored. */
  function value(name: string, raw: unknown): string {
    if (typeof raw === "boolean") return t(raw ? "admin.audit.yes" : "admin.audit.no");
    if (Array.isArray(raw)) return raw.join(", ");
    const text = String(raw);
    if (name === "from" || name === "to") {
      if (Object.hasOwn(en.owner.status, text)) return t(`owner.status.${text as keyof typeof en.owner.status}`);
      if (Object.hasOwn(en.reservations.statusName, text)) {
        return t(`reservations.statusName.${text as keyof typeof en.reservations.statusName}`);
      }
    }
    return text;
  }

  return (
    <ul className="space-y-3">
      {events.map((event) => {
        const action = isAction(event.action) ? t(`admin.audit.actions.${event.action}`) : event.action;
        const when = formatDateTime(event.occurredAt, "Asia/Phnom_Penh", locale);
        const name = `${action} ${when}`;
        const details = Object.entries(event.details);
        return (
          <li key={event.id} className={`${panelClass} space-y-3 p-4 sm:p-5`}>
            <p className="flex items-center gap-3 border-b border-line pb-3 font-semibold text-ink">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-peach text-brand">
                <HistoryIcon className="size-4" />
              </span>
              {action}
            </p>
            <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className="text-ink-soft">{t("admin.audit.time")}</dt>
              <dd>{when}</dd>
              <dt className="text-ink-soft">{t("admin.audit.who")}</dt>
              <dd className="break-words">
                {event.actorName} ({t(`account.roleName.${event.actorRole}`)})
              </dd>
              {event.targetName && (
                <>
                  <dt className="text-ink-soft">{t("admin.audit.about")}</dt>
                  <dd className="break-words">
                    <Link href={href(`/admin/users/${event.targetId}`)} className={textLinkClass}>
                      {event.targetName}
                    </Link>
                  </dd>
                </>
              )}
              {event.restaurantName && event.restaurantId && (
                <>
                  <dt className="text-ink-soft">{t("admin.audit.restaurant")}</dt>
                  <dd className="break-words">
                    <Link href={href(`/admin/restaurants/${event.restaurantId}`)} className={textLinkClass}>
                      {event.restaurantName}
                    </Link>
                  </dd>
                </>
              )}
              {details.map(([key, raw]) => (
                <div key={key} className="contents">
                  <dt className="text-ink-soft">{isDetail(key) ? t(`admin.audit.detail.${key}`) : key}</dt>
                  <dd className="break-words">{value(key, raw)}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2">
              {onActor && (
                <button type="button" className={adminButtonClass} onClick={() => onActor(event)}>
                  <Named label={t("admin.audit.onlyPerson")} name={name} />
                </button>
              )}
              {onRestaurant && event.restaurantId && (
                <button type="button" className={adminButtonClass} onClick={() => onRestaurant(event)}>
                  <Named label={t("admin.audit.onlyRestaurant")} name={name} />
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

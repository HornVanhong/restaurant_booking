"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import {
  getAnalytics,
  getWeeklyHours,
  listRestaurantReservations,
  listTables,
  submitRestaurant,
} from "@/lib/api/owner";
import type { OwnerRestaurant } from "@/lib/api/types";
import { formatDate, formatTime, todayIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Loaded } from "./Loaded";
import { Notice, useNotice } from "./Notice";
import { PageTitle } from "./ui";
import { useResource } from "./useResource";

interface Props {
  restaurant: OwnerRestaurant;
  onChanged: (restaurant: OwnerRestaurant) => void;
  onReload: () => void;
}

/** Status, what is still missing, and today (SPEC-005 §2.2). */
export function Overview({ restaurant, onChanged, onReload }: Props) {
  const { t } = useI18n();
  return (
    <>
      <PageTitle>{t("owner.nav.overview")}</PageTitle>
      <StatusPanel restaurant={restaurant} onChanged={onChanged} onReload={onReload} />
      <Checklist restaurant={restaurant} />
      <Today restaurant={restaurant} />
    </>
  );
}

function StatusPanel({ restaurant: r, onChanged, onReload }: Props) {
  const { t, href } = useI18n();
  const [busy, setBusy] = useState(false);
  const { notice, succeed, fail } = useNotice();
  const canSubmit = r.status === "DRAFT" || r.status === "REJECTED";

  async function submit() {
    setBusy(true);
    try {
      onChanged(await submitRestaurant(r.id));
      succeed("owner.overview.submitted", { focus: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_STATUS_TRANSITION") {
        fail("owner.overview.changed", { focus: true });
        onReload();
      } else {
        fail(errorMessageKey(err), { focus: true });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${cardClass} space-y-3`}>
      <Notice notice={notice} />
      <p>{t(`owner.overview.statusText.${r.status}`)}</p>
      {r.statusReason && (r.status === "REJECTED" || r.status === "SUSPENDED") && (
        <p>
          <span className="font-semibold">{t("owner.overview.reason")}: </span>
          {r.statusReason}
        </p>
      )}
      {canSubmit && (
        <Button type="button" busy={busy} onClick={submit}>
          {busy ? t("owner.overview.submitting") : t("owner.overview.submit")}
        </Button>
      )}
      {r.status === "APPROVED" && (
        <p>
          <Link href={href(`/restaurants/${r.slug}`)} className={textLinkClass}>
            {t("owner.overview.viewPublic")}
          </Link>
        </p>
      )}
    </section>
  );
}

function Checklist({ restaurant: r }: { restaurant: OwnerRestaurant }) {
  const { t, href } = useI18n();
  const setup = useResource(
    async () => {
      const [hours, tables] = await Promise.all([getWeeklyHours(r.id), listTables(r.id)]);
      return { hours: hours.weekly.length > 0, table: tables.some((x) => x.active) };
    },
    r.id,
  );

  return (
    <Loaded resource={setup}>
      {(found) => {
        const root = `/owner/restaurants/${r.id}`;
        const groups = [
          {
            title: "owner.overview.required",
            items: [
              ["phone", Boolean(r.phone), "/profile"],
              ["address", Boolean(r.address.line), "/profile"],
              ["province", Boolean(r.address.province), "/profile"],
              ["cuisine", r.cuisines.length > 0, "/profile"],
              ["hours", found.hours, "/hours"],
            ],
          },
          { title: "owner.overview.bookingRequired", items: [["table", found.table, "/tables"]] },
        ] as const;
        if (groups.every((g) => g.items.every(([, done]) => done))) return null;
        return (
          <section className={`${cardClass} space-y-4`}>
            {groups.map((group) => (
              <div key={group.title}>
                <h2 className="font-semibold">{t(group.title)}</h2>
                <ul className="mt-2 space-y-1">
                  {group.items.map(([item, done, page]) => (
                    <li key={item} className="flex flex-wrap items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`flex size-6 items-center justify-center rounded-full text-sm ${
                          done ? "bg-emerald-100 text-emerald-800" : "border border-dashed border-stone-400"
                        }`}
                      >
                        {done ? "✓" : "○"}
                      </span>
                      {done ? (
                        <span>{t(`owner.overview.item.${item}`)}</span>
                      ) : (
                        <Link href={href(`${root}${page}`)} className={textLinkClass}>
                          {t(`owner.overview.item.${item}`)}
                        </Link>
                      )}
                      <span className="text-sm text-stone-600">
                        {t(done ? "owner.overview.done" : "owner.overview.missing")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        );
      }}
    </Loaded>
  );
}

function Today({ restaurant: r }: { restaurant: OwnerRestaurant }) {
  const { t, locale, href } = useI18n();
  const today = useResource(
    async () => {
      const date = todayIn(r.timeZone);
      const [figures, confirmed] = await Promise.all([
        getAnalytics(r.id, date, date),
        listRestaurantReservations(r.id, { from: date, to: date, status: "CONFIRMED" }),
      ]);
      return { date, figures, confirmed: confirmed.items };
    },
    r.id,
  );

  return (
    <Loaded resource={today}>
      {({ date, figures, confirmed }) => {
        // Cancelled and missed bookings don't count, the same basis as the guest figure.
        const active = figures.byStatus.CONFIRMED.reservations + figures.byStatus.COMPLETED.reservations;
        return (
          <section className={`${cardClass} space-y-3`}>
            <h2 className="font-semibold">{t("owner.overview.today", { date: formatDate(date, locale) })}</h2>
            <p className="flex flex-wrap gap-2 font-medium [&>span]:rounded-xl [&>span]:bg-orange-50 [&>span]:px-4 [&>span]:py-2 [&>span]:text-orange-800">
              <span>{t("owner.overview.todayReservations", { count: active })}</span>
              <span>{t("owner.overview.todayCovers", { count: figures.totals.covers })}</span>
            </p>
            {confirmed.length === 0 ? (
              <p className="text-stone-600">{t("owner.overview.noneToday")}</p>
            ) : (
              <ul className="divide-y divide-stone-200">
                {confirmed.map((x) => (
                  <li key={x.id} className="flex flex-wrap gap-x-4 py-2">
                    <span className="font-medium">{formatTime(x.startsAt, r.timeZone)}</span>
                    <span>{t("booking.people", { count: x.partySize })}</span>
                    <span>{t("owner.reservations.table", { label: x.table.label })}</span>
                    <span>{x.guest.name}</span>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <Link href={href(`/owner/restaurants/${r.id}/reservations`)} className={textLinkClass}>
                {t("owner.overview.seeReservations")}
              </Link>
            </p>
          </section>
        );
      }}
    </Loaded>
  );
}

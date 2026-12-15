"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { smallButtonClass } from "@/components/owner/ui";
import { RequireRole } from "@/components/auth/RequireRole";
import { cardClass, emptyClass, subNavClass, subNavLinkClass, textLinkClass } from "@/components/ui/styles";
import { listMyReservations } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Page, Reservation } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { formatDate, formatTime } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { StatusBadge } from "./StatusBadge";

const SCOPES = ["upcoming", "past"] as const;

export function ReservationList() {
  return (
    <RequireRole roles={["CUSTOMER"]}>
      <ListContent />
    </RequireRole>
  );
}

export function ReservationItem({ reservation: r, index = 0 }: { reservation: Reservation; index?: number }) {
  const { locale, t, href } = useI18n();
  return (
    <li
      className={`${cardClass} motion-pop flex gap-4 transition duration-300 ease-(--ease-soft) hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-lift`}
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
    >
      <DateTile date={r.localDate} locale={locale} active={r.status === "CONFIRMED"} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="font-display text-xl tracking-tight break-words">
            <Link href={href(`/restaurants/${r.restaurant.slug}`)} className="hover:text-orange-800 hover:underline">
              {r.restaurant.name}
            </Link>
          </p>
          <StatusBadge status={r.status} />
        </div>
        <p className="mt-1 font-medium">
          {formatDate(r.localDate, locale)}, {formatTime(r.startsAt, r.restaurant.timeZone)}
        </p>
        <p className="text-sm text-stone-600">
          {t("booking.people", { count: r.partySize })} · {t("booking.reference")} {r.reference}
        </p>
        <p className="mt-3">
          <Link href={href(`/account/reservations/${r.id}`)} className={`${smallButtonClass} text-center`}>
            {t("reservations.view", { reference: r.reference })}
          </Link>
        </p>
      </div>
    </li>
  );
}

/** A glanceable calendar leaf. Hidden from screen readers: the full date is in the text beside it. */
function DateTile({ date, locale, active }: { date: string; locale: Locale; active: boolean }) {
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  return (
    <div
      aria-hidden="true"
      className={`flex w-16 shrink-0 flex-col items-center self-start rounded-xl border py-2 max-[24rem]:hidden ${
        active ? "border-orange-200 bg-orange-50 text-orange-800" : "border-stone-200 bg-stone-100 text-stone-700"
      }`}
    >
      <span className="text-xs font-semibold uppercase">{month}</span>
      <span className="font-display text-2xl leading-tight tabular-nums">{Number(date.slice(8))}</span>
    </div>
  );
}

function ListContent() {
  const { t, href } = useI18n();
  const search = useSearchParams();
  const scope = search.get("scope") === "past" ? "past" : "upcoming";
  const pageNumber = Math.max(0, Math.trunc(Number(search.get("page")) || 0));
  const request = `${scope}|${pageNumber}`;
  const [loaded, setLoaded] = useState<{ request: string; page?: Page<Reservation>; error?: MessageKey } | null>(null);

  useEffect(() => {
    let stale = false;
    listMyReservations(scope, pageNumber)
      .then((page) => !stale && setLoaded({ request, page }))
      .catch((err: unknown) => !stale && setLoaded({ request, error: errorMessageKey(err) }));
    return () => {
      stale = true;
    };
  }, [request, scope, pageNumber]);

  const current = loaded?.request === request ? loaded : null;
  const page = current?.page;
  const pageHref = (n: number) => href(`/account/reservations?scope=${scope}&page=${n}`);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl tracking-tight">{t("reservations.title")}</h1>
      <nav aria-label={t("reservations.tabs")} className={`${subNavClass} flex flex-wrap gap-1`}>
        {SCOPES.map((s) => (
          <Link
            key={s}
            href={href(`/account/reservations?scope=${s}`)}
            aria-current={s === scope ? "page" : undefined}
            className={subNavLinkClass}
          >
            {t(`reservations.${s}`)}
          </Link>
        ))}
      </nav>
      <div className="mt-6">
        {current?.error ? (
          <p role="alert">{t(current.error)}</p>
        ) : !page ? (
          <p aria-busy="true">{t("common.loading")}</p>
        ) : page.items.length === 0 ? (
          <p className={emptyClass}>
            {t(scope === "upcoming" ? "reservations.emptyUpcoming" : "reservations.emptyPast")}{" "}
            <Link href={href("/restaurants")} className={textLinkClass}>
              {t("reservations.findRestaurant")}
            </Link>
          </p>
        ) : (
          <>
            <ul className="space-y-4">
              {page.items.map((r, index) => (
                <ReservationItem key={r.id} reservation={r} index={index} />
              ))}
            </ul>
            {page.totalPages > 1 && (
              <nav aria-label={t("common.pagination")} className="mt-6 flex items-center justify-center gap-4">
                {page.page > 0 && (
                  <Link href={pageHref(page.page - 1)} className={textLinkClass}>
                    {t("common.previous")}
                  </Link>
                )}
                <span aria-current="page">{t("common.pageOf", { page: page.page + 1, total: page.totalPages })}</span>
                {page.page + 1 < page.totalPages && (
                  <Link href={pageHref(page.page + 1)} className={textLinkClass}>
                    {t("common.next")}
                  </Link>
                )}
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}

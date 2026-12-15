"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { RequireRole } from "@/components/auth/RequireRole";
import { ArrowIcon, CalendarIcon, ClockIcon, UserIcon } from "@/components/icons";
import { emptyClass, subNavClass, subNavLinkClass, textLinkClass } from "@/components/ui/styles";
import { listMyReservations } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Page, Reservation } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { formatDate, formatMonthShort, formatTime } from "@/lib/i18n/format";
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
      className="motion-pop group relative flex gap-4 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-card transition duration-300 ease-(--ease-soft) hover:-translate-y-1 hover:border-orange-300 hover:shadow-lift has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-orange-700 has-[a:focus-visible]:ring-offset-2 sm:p-5"
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
    >
      <DateTile date={r.localDate} locale={locale} active={r.status === "CONFIRMED"} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p className="font-display text-xl tracking-tight break-words">
            {/* Above the card-wide link below, so the restaurant name still goes to the restaurant. */}
            <Link
              href={href(`/restaurants/${r.restaurant.slug}`)}
              className="relative z-10 hover:text-orange-800 hover:underline"
            >
              {r.restaurant.name}
            </Link>
          </p>
          <StatusBadge status={r.status} />
        </div>
        <p className="mt-2 flex items-center gap-2 font-medium text-stone-900">
          <CalendarIcon className="size-4 shrink-0 text-orange-700" />
          <span>{formatDate(r.localDate, locale)}</span>
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-700">
          <span className="inline-flex items-center gap-1.5">
            <ClockIcon className="size-4 shrink-0 text-orange-700" />
            {formatTime(r.startsAt, r.restaurant.timeZone)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserIcon className="size-4 shrink-0 text-orange-700" />
            {t("booking.people", { count: r.partySize })}
          </span>
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs text-stone-700">
            {t("booking.reference")} <span className="font-mono font-semibold text-stone-900">{r.reference}</span>
          </p>
          {/* The link covers the whole card; its name stays "View reservation …" for screen readers. */}
          <Link
            href={href(`/account/reservations/${r.id}`)}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-700 transition duration-300 ease-(--ease-spring) group-hover:bg-orange-700 group-hover:text-white after:absolute after:inset-0 after:rounded-2xl"
          >
            <span className="sr-only">{t("reservations.view", { reference: r.reference })}</span>
            <ArrowIcon className="size-5 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </li>
  );
}

/** A glanceable calendar leaf. Hidden from screen readers: the full date is in the text beside it. */
function DateTile({ date, locale, active }: { date: string; locale: Locale; active: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`flex w-16 shrink-0 flex-col items-center justify-center self-start rounded-xl py-3 max-[24rem]:hidden sm:self-stretch ${
        active
          ? "bg-linear-to-b from-orange-700 to-orange-800 text-white shadow-md shadow-orange-700/25"
          : "bg-stone-100 text-stone-700 ring-1 ring-stone-200"
      }`}
    >
      <span className="text-sm font-bold tracking-wide uppercase">{formatMonthShort(date, locale)}</span>
      <span className="font-display text-3xl leading-tight tabular-nums">{Number(date.slice(8))}</span>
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
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl tracking-tight">{t("reservations.title")}</h1>
      <nav aria-label={t("reservations.tabs")} className={`${subNavClass} flex w-fit flex-wrap gap-1`}>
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
            <ul className="grid gap-4 lg:grid-cols-2">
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

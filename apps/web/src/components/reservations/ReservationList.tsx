"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { CountUp } from "@/components/about/CountUp";
import { RequireRole } from "@/components/auth/RequireRole";
import { ArrowIcon, CalendarIcon, CheckIcon, CloseIcon, PlateIcon, SearchIcon } from "@/components/icons";
import { controlClass, subNavLinkClass } from "@/components/ui/styles";
import { listMyReservations } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Page, Reservation } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { ReservationItem } from "./ReservationCard";

export { ReservationItem };

/** `cancelled` is not a list of its own in the API: it is the cancelled ones among the past. */
const SCOPES = ["upcoming", "past", "cancelled"] as const;
type Scope = (typeof SCOPES)[number];
/** The most the API returns in one page. The summary and the cancelled tab read the past reservations up to this many. */
export const PAST_LIMIT = 100;

export function ReservationList() {
  return (
    <RequireRole roles={["CUSTOMER"]}>
      <ListContent />
    </RequireRole>
  );
}

export interface Summary {
  upcoming: number;
  past: Page<Reservation>;
}

function ListContent() {
  const { t, href } = useI18n();
  const search = useSearchParams();
  const raw = search.get("scope");
  const scope: Scope = raw === "past" || raw === "cancelled" ? raw : "upcoming";
  const pageNumber = Math.max(0, Math.trunc(Number(search.get("page")) || 0));
  const [reloads, setReloads] = useState(0);
  const [notice, setNotice] = useState<{ message: MessageKey; kind: "done" | "stale" } | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  // The list of the open tab. The cancelled tab reads from the summary below instead.
  const request = `${scope}|${pageNumber}|${reloads}`;
  const [loaded, setLoaded] = useState<{ request: string; page?: Page<Reservation>; error?: MessageKey } | null>(null);
  useEffect(() => {
    if (scope === "cancelled") return;
    let stale = false;
    listMyReservations(scope, pageNumber)
      .then((page) => !stale && setLoaded({ request, page }))
      .catch((err: unknown) => !stale && setLoaded({ request, error: errorMessageKey(err) }));
    return () => {
      stale = true;
    };
  }, [request, scope, pageNumber]);

  // The numbers above the list: how many are coming up, and how the past ones ended.
  const [summary, setSummary] = useState<{ reloads: number; value?: Summary; error?: MessageKey } | null>(null);
  useEffect(() => {
    let stale = false;
    Promise.all([listMyReservations("upcoming", 0, 1), listMyReservations("past", 0, PAST_LIMIT)])
      .then(([upcoming, past]) => !stale && setSummary({ reloads, value: { upcoming: upcoming.totalElements, past } }))
      .catch((err: unknown) => !stale && setSummary({ reloads, error: errorMessageKey(err) }));
    return () => {
      stale = true;
    };
  }, [reloads]);
  const totals = summary?.reloads === reloads ? summary : null;

  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  const current = scope === "cancelled" ? null : loaded?.request === request ? loaded : null;
  const cancelledPage = useMemo(
    () => totals?.value?.past.items.filter((r) => r.status === "CANCELLED"),
    [totals],
  );

  let items: Reservation[] | undefined;
  let error: MessageKey | undefined;
  let page: Page<Reservation> | undefined;
  if (scope === "cancelled") {
    items = cancelledPage;
    error = totals?.error;
  } else {
    page = current?.page;
    items = page?.items;
    error = current?.error;
  }
  const truncated = scope === "cancelled" && totals?.value && totals.value.past.totalElements > PAST_LIMIT;
  const pageHref = (n: number) => href(`/account/reservations?scope=${scope}&page=${n}`);

  return (
    <div className="mx-auto w-full max-w-[75rem] px-4 py-8 sm:px-6 sm:py-12">
      <Header />
      {totals?.error ? null : <SummaryCards totals={totals?.value} />}

      <nav
        aria-label={t("reservations.tabs")}
        className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-[#eae6e1]"
      >
        <ul className="flex flex-wrap gap-1">
          {SCOPES.map((s) => (
            <li key={s}>
              <Link
                href={href(`/account/reservations?scope=${s}`)}
                aria-current={s === scope ? "page" : undefined}
                className={`${subNavLinkClass} rounded-b-none px-4 py-3 text-base`}
              >
                {t(s === "cancelled" ? "reservations.cancelledTab" : `reservations.${s}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {notice && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className={`motion-pop mt-6 rounded-2xl border px-4 py-3 text-sm font-medium outline-offset-4 ${
            notice.kind === "done"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {t(notice.message)}
        </p>
      )}

      <div className="mt-6">
        {error ? (
          <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-900">
            <p className="font-medium">{t(error)}</p>
            <button
              type="button"
              onClick={() => setReloads((n) => n + 1)}
              className="mt-4 inline-flex min-h-10 items-center rounded-full border border-red-300 bg-white px-5 text-sm font-semibold text-red-800 transition hover:bg-red-100"
            >
              {t("reservations.retry")}
            </button>
          </div>
        ) : !items ? (
          <LoadingCards />
        ) : (
          <>
            {/* Keyed by tab, so the cards settle in again and the search starts empty on every tab. */}
            <Cards
              key={`${scope}|${pageNumber}`}
              scope={scope}
              items={items}
              onCancelled={() => {
                setNotice({ message: "reservations.cancelled", kind: "done" });
                setReloads((n) => n + 1);
              }}
              onStale={(message) => {
                setNotice({ message, kind: "stale" });
                setReloads((n) => n + 1);
              }}
            />
            {truncated && (
              <p className="mt-4 text-sm text-stone-600">{t("reservations.truncated", { count: PAST_LIMIT })}</p>
            )}
            {page && page.totalPages > 1 && (
              <nav aria-label={t("common.pagination")} className="mt-8 flex items-center justify-center gap-4">
                {page.page > 0 && (
                  <Link href={pageHref(page.page - 1)} className="font-medium text-orange-800 hover:underline">
                    {t("common.previous")}
                  </Link>
                )}
                <span aria-current="page">{t("common.pageOf", { page: page.page + 1, total: page.totalPages })}</span>
                {page.page + 1 < page.totalPages && (
                  <Link href={pageHref(page.page + 1)} className="font-medium text-orange-800 hover:underline">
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

function Header() {
  const { t, href } = useI18n();
  return (
    <header className="motion-enter flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-orange-700 ring-1 ring-orange-200"
        >
          <PlateIcon className="size-8" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-3xl tracking-tight text-stone-900 sm:text-4xl">{t("reservations.heading")}</h1>
          <p className="mt-1 text-stone-600">{t("reservations.subtitle")}</p>
        </div>
      </div>
      <Link
        href={href("/restaurants")}
        className="group/find inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-5 text-sm font-semibold text-stone-900 transition duration-300 ease-(--ease-soft) hover:border-orange-300 hover:bg-orange-50"
      >
        {t("reservations.findRestaurant")}
        <ArrowIcon className="size-4 transition-transform duration-300 group-hover/find:translate-x-0.5" />
      </Link>
    </header>
  );
}

/**
 * Three counts, all read from the customer's own reservations. "Upcoming" is the API's total; "completed" and
 * "cancelled" count the past ones by status. When there are more past reservations than one page returns, the counts
 * are a lower bound and are shown with a plus sign.
 */
export function SummaryCards({ totals }: { totals?: Summary }) {
  const { t, locale } = useI18n();
  const items: { key: "upcoming" | "completed" | "cancelled"; Icon: typeof CalendarIcon; tone: string; value?: number }[] = [
    { key: "upcoming", Icon: CalendarIcon, tone: "bg-orange-100 text-orange-800", value: totals?.upcoming },
    {
      key: "completed",
      Icon: CheckIcon,
      tone: "bg-emerald-100 text-emerald-800",
      value: totals?.past.items.filter((r) => r.status === "COMPLETED").length,
    },
    {
      key: "cancelled",
      Icon: CloseIcon,
      tone: "bg-stone-200 text-stone-800",
      value: totals?.past.items.filter((r) => r.status === "CANCELLED").length,
    },
  ];
  const more = totals !== undefined && totals.past.totalElements > PAST_LIMIT;
  return (
    <section aria-label={t("reservations.summaryLabel")} className="mt-8">
      <ul className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {items.map(({ key, Icon, tone, value }, i) => (
          <li
            key={key}
            style={{ "--i": i } as React.CSSProperties}
            className="motion-pop flex h-full flex-col items-start gap-3 rounded-2xl border border-[#eae6e1] bg-white p-3.5 shadow-card sm:flex-row sm:items-center sm:gap-4 sm:p-5"
          >
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl sm:size-12 ${tone}`}>
              <Icon className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-3xl leading-none tabular-nums">
                {value === undefined ? (
                  <span aria-hidden="true" className="block h-7 w-10 rounded-full bg-stone-200 motion-safe:animate-pulse" />
                ) : (
                  <>
                    <CountUp value={value} locale={locale} />
                    {key !== "upcoming" && more ? "+" : ""}
                  </>
                )}
              </p>
              <p className="mt-1.5 text-xs font-medium text-stone-600 sm:text-sm">{t(`reservations.summary.${key}`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Cards({
  scope,
  items,
  onCancelled,
  onStale,
}: {
  scope: Scope;
  items: Reservation[];
  onCancelled: () => void;
  onStale: (message: MessageKey) => void;
}) {
  const { t, href } = useI18n();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  // Filters the reservations on this page only: the API has no search.
  const shown = needle
    ? items.filter((r) => r.restaurant.name.toLowerCase().includes(needle) || r.reference.toLowerCase().includes(needle))
    : items;

  if (items.length === 0) {
    if (scope === "upcoming") return <Welcome />;
    return (
      <p className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-stone-700">
        {t(scope === "past" ? "reservations.emptyPast" : "reservations.emptyCancelled")}{" "}
        <Link href={href("/restaurants")} className="font-medium text-orange-800 underline underline-offset-4">
          {t("reservations.findRestaurant")}
        </Link>
      </p>
    );
  }
  return (
    <>
      <div className="relative mb-5 max-w-md">
        <label htmlFor={searchId} className="sr-only">
          {t("reservations.search")}
        </label>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-stone-500" />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("reservations.searchPlaceholder")}
          className={`${controlClass} pl-11`}
        />
      </div>
      {shown.length === 0 ? (
        <p role="status" className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-stone-700">
          {t("reservations.noMatch")}
        </p>
      ) : (
        <ul className="space-y-4">
          {shown.map((r, index) => (
            <ReservationItem
              key={r.id}
              reservation={r}
              index={index}
              onCancelled={onCancelled}
              onStale={onStale}
            />
          ))}
        </ul>
      )}
    </>
  );
}

/** Nothing upcoming: a welcome rather than an empty list. The photo is a local file, as decoration. */
export function Welcome({ text = "reservations.welcome.text" }: { text?: MessageKey }) {
  const { t, href } = useI18n();
  return (
    <section className="motion-pop relative isolate overflow-hidden rounded-3xl bg-stone-900 text-white shadow-lift">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/hero-dinner-sm.jpg" alt="" className="absolute inset-0 -z-20 size-full object-cover" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-stone-950/90 via-stone-950/70 to-stone-950/30" />
      <div className="max-w-xl px-6 py-12 sm:px-12 sm:py-16">
        <h2 className="font-display text-3xl leading-tight text-balance sm:text-4xl">{t("reservations.welcome.title")}</h2>
        <p className="mt-4 text-lg text-stone-200">{t(text)}</p>
        <Link
          href={href("/restaurants")}
          className="group/go mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-orange-500 px-7 font-bold text-stone-950 transition duration-300 ease-(--ease-soft) hover:-translate-y-0.5 hover:bg-orange-400 hover:shadow-lg"
        >
          {t("reservations.welcome.explore")}
          <ArrowIcon className="size-5 transition-transform duration-300 group-hover/go:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}

/** Cards in the shape of the real ones, while the list loads. Decoration; the page says it is busy. */
export function LoadingCards() {
  const { t } = useI18n();
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        {t("common.loading")}
      </p>
      <ul aria-hidden="true" className="space-y-4">
        {[0, 1, 2].map((i) => (
          <li
            key={i}
            className="flex flex-col overflow-hidden rounded-3xl border border-[#eae6e1] bg-white motion-safe:animate-pulse md:flex-row"
          >
            <span className="block aspect-[16/9] w-full bg-stone-200 md:aspect-auto md:min-h-48 md:w-64" />
            <span className="block flex-1 space-y-4 p-6">
              <span className="block h-6 w-1/2 rounded-full bg-stone-200" />
              <span className="block h-4 w-2/3 rounded-full bg-stone-200" />
              <span className="block h-4 w-1/3 rounded-full bg-stone-200" />
              <span className="block h-7 w-32 rounded-lg bg-stone-200" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

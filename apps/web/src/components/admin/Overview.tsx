"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { provinceKey } from "@/components/discovery/options";
import {
  AlertIcon,
  ArrowIcon,
  CalendarIcon,
  CheckIcon,
  HistoryIcon,
  RefreshIcon,
  StoreIcon,
  UsersIcon,
} from "@/components/icons";
import { RestaurantStatusBadge } from "@/components/owner/RestaurantStatusBadge";
import { Named } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { Field } from "@/components/ui/Field";
import { getStatistics, listAdminRestaurants, listAuditEvents, type Statistics } from "@/lib/api/admin";
import { formatDate, formatDateShort, formatDateTime, localDateIn, todayIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { en } from "@/lib/i18n/messages/en";

import { DailyReservations } from "./DailyReservations";
import {
  adminButtonClass,
  AdminHeader,
  AdminLoaded,
  Avatar,
  EmptyState,
  hoverLiftClass,
  Monogram,
  Panel,
  panelClass,
  SkeletonBlock,
  SkeletonRows,
  toolbarClass,
  toolbarSubmitClass,
} from "./ui";

const ZONE = "Asia/Phnom_Penh";
/** Chart series in a fixed order; checked for colour-blind separation, and every value is also in a table. */
const SERIES = ["var(--color-series-1)", "var(--color-series-2)", "var(--color-series-3)", "var(--color-series-4)"];

interface Range {
  from: string;
  to: string;
}

interface Part {
  name: string;
  count: number;
  color: string;
}

export function Overview() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const [draft, setDraft] = useState<Range>({ from: "", to: "" });
  const [range, setRange] = useState<Range>({ from: "", to: "" });
  const [invalid, setInvalid] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const statistics = useResource(
    () => getStatistics(range.from || undefined, range.to || undefined),
    `${range.from}/${range.to}/${refresh}`,
  );
  // Always the restaurants waiting now, whatever range is shown.
  const waiting = useResource(() => listAdminRestaurants({ status: "PENDING_REVIEW", size: 5 }), `waiting/${refresh}`);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const complete = draft.from !== "" && draft.to !== "" && draft.from <= draft.to;
    const empty = draft.from === "" && draft.to === "";
    setInvalid(!complete && !empty);
    if (complete || empty) setRange(draft);
  }

  return (
    <>
      <AdminHeader
        title={t("admin.nav.overview")}
        description={
          <>
            <span className="block font-editorial text-xl text-brand-deep sm:text-2xl">
              {t("admin.overview.greeting", { name: user?.displayName ?? "" })}
            </span>
            <span className="mt-1 block">{t("admin.overview.subtitle")}</span>
          </>
        }
        actions={
          <>
            <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm text-ink-soft shadow-sm">
              <CalendarIcon className="size-4 text-brand" />
              {formatDate(todayIn(ZONE), locale)}
            </span>
            <button
              type="button"
              className={`${adminButtonClass} min-h-10 px-4`}
              onClick={() => setRefresh((n) => n + 1)}
            >
              <RefreshIcon className="size-4" />
              {t("admin.overview.refresh")}
            </button>
          </>
        }
      />

      <form onSubmit={apply} noValidate className={`${toolbarClass} [&>div]:max-w-[15rem]`}>
        <p className="w-full text-sm font-semibold text-ink">{t("admin.overview.range")}</p>
        <Field
          label={t("admin.overview.from")}
          type="date"
          value={draft.from}
          onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
        />
        <Field
          label={t("admin.overview.to")}
          type="date"
          value={draft.to}
          onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
          error={invalid ? t("admin.overview.rangeError") : undefined}
        />
        <button type="submit" className={toolbarSubmitClass}>
          {t("admin.overview.apply")}
        </button>
        <button
          type="button"
          className={`${adminButtonClass} min-h-[2.875rem] px-5 max-sm:w-full sm:mt-[1.625rem]`}
          onClick={() => {
            setDraft({ from: "", to: "" });
            setRange({ from: "", to: "" });
            setInvalid(false);
          }}
        >
          {t("admin.overview.all")}
        </button>
        <p role="status" className="w-full text-sm text-ink-soft">
          {range.from
            ? t("admin.overview.showingRange", {
                from: formatDate(range.from, locale),
                to: formatDate(range.to, locale),
              })
            : t("admin.overview.showingAll")}
        </p>
      </form>

      {/* Bento: totals and their make-up on top, today's work below. */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-5">
        <AdminLoaded
          resource={statistics}
          skeleton={
            <>
              <SkeletonBlock className="h-64 lg:col-span-4" />
              <SkeletonBlock className="h-64 lg:col-span-4" />
              <SkeletonBlock className="h-64 sm:col-span-2 lg:col-span-4 lg:row-span-2 lg:h-auto" />
            </>
          }
        >
          {(data) => <Totals data={data} />}
        </AdminLoaded>
        <Waiting resource={waiting} />
        <DailyReservations refresh={refresh} className="sm:col-span-2 lg:col-span-8" />
        <RecentActivity refresh={refresh} />
        <ReviewQueue resource={waiting} />
      </div>
    </>
  );
}

function Totals({ data }: { data: Statistics }) {
  const { t } = useI18n();
  const accounts: Part[] = (["CUSTOMER", "RESTAURANT_OWNER", "ADMIN"] as const).map((k, i) => ({
    name: t(`account.roleName.${k}`),
    count: data.users[k],
    color: [SERIES[0], SERIES[3], SERIES[2]][i],
  }));
  const restaurants: Part[] = (["DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"] as const).map((k) => ({
    name: t(`owner.status.${k}`),
    count: data.restaurants[k],
    color: SERIES[0],
  }));
  const reservations: Part[] = (["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const).map((k, i) => ({
    name: t(`reservations.statusName.${k}`),
    count: data.reservations[k],
    color: SERIES[i],
  }));
  return (
    <>
      <Tile
        title={t("admin.overview.users")}
        icon={<UsersIcon className="size-5" />}
        className="lg:col-span-4"
        total={data.users.total}
      >
        <StackedBar parts={accounts} total={data.users.total} />
        <Legend title={t("admin.overview.users")} parts={accounts} total={data.users.total} swatches />
      </Tile>
      <Tile
        title={t("admin.overview.restaurants")}
        icon={<StoreIcon className="size-5" />}
        className="lg:col-span-4"
        total={data.restaurants.total}
      >
        <Legend title={t("admin.overview.restaurants")} parts={restaurants} total={data.restaurants.total} bars />
      </Tile>
      <ReservationsDonut parts={reservations} total={data.reservations.total} />
    </>
  );
}

/** A total and its parts. The first paragraph is the total; the table holds the same numbers (TC-167, TC-174). */
function Tile({
  title,
  icon,
  total,
  className,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  total: number;
  className: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`${panelClass} ${hoverLiftClass} flex flex-col p-5 sm:p-6 motion-safe:animate-[tile-in_0.45s_var(--ease-soft)_both] ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="text-sm font-semibold text-ink-soft">
          {title}
        </h2>
        <span aria-hidden="true" className="grid size-10 place-items-center rounded-2xl bg-peach text-brand">
          {icon}
        </span>
      </div>
      <p className="mt-1 font-editorial text-5xl text-ink tabular-nums">{total}</p>
      <div className="mt-auto flex flex-col gap-4 pt-5">{children}</div>
    </section>
  );
}

const share = (count: number, total: number) => (total ? `${Math.round((count / total) * 100)}%` : "0%");

/** One whole split into parts, with a 2 px white gap between them. Decorative: the table below has the numbers. */
function StackedBar({ parts, total }: { parts: Part[]; total: number }) {
  return (
    <span aria-hidden="true" className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-cream">
      {total > 0 &&
        parts
          .filter((p) => p.count > 0)
          .map((p) => (
            <span
              key={p.name}
              className="h-full first:rounded-l-full last:rounded-r-full origin-left motion-safe:animate-[grow-x_0.6s_var(--ease-soft)_both]"
              style={{ width: `${(p.count / total) * 100}%`, background: p.color }}
            />
          ))}
    </span>
  );
}

/**
 * The table of parts. A row reads "name count" to screen readers (TC-167); the share and the bar are seen only, and
 * they stay out of the count cell so the cells still add up to the total (TC-174).
 */
function Legend({
  title,
  parts,
  total,
  swatches,
  bars,
}: {
  title: string;
  parts: Part[];
  total: number;
  swatches?: boolean;
  bars?: boolean;
}) {
  const { t } = useI18n();
  const largest = Math.max(1, ...parts.map((p) => p.count));
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{title}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{t("admin.overview.group")}</th>
          <th scope="col">{t("admin.overview.count")}</th>
        </tr>
      </thead>
      <tbody>
        {parts.map((p) => (
          <tr key={p.name}>
            <th scope="row" className="py-1.5 pr-3 text-left font-normal text-ink">
              <span className="flex items-center gap-2">
                {swatches && (
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
                )}
                <span className="min-w-0 flex-1">{p.name}</span>
                <span aria-hidden="true" className="text-xs text-ink-soft tabular-nums">
                  {share(p.count, total)}
                </span>
              </span>
              {bars && (
                <span aria-hidden="true" className="mt-1.5 block h-2 rounded-full bg-cream">
                  <span
                    className="block h-full rounded-full bg-[linear-gradient(90deg,#eba98c,#c65d35)] origin-left motion-safe:animate-[grow-x_0.6s_var(--ease-soft)_both]"
                    style={{ width: p.count ? `max(8px, ${(p.count / largest) * 100}%)` : 0 }}
                  />
                </span>
              )}
            </th>
            <td className="py-1.5 text-right align-top font-semibold text-ink tabular-nums">{p.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const R = 52;
const STROKE = 14;
const CIRCUMFERENCE = 2 * Math.PI * R;

/** Reservations by status as a ring with rounded ends; the total sits in the middle as the region's first paragraph. */
function ReservationsDonut({ parts, total }: { parts: Part[]; total: number }) {
  const { t, href } = useI18n();
  const id = useId();
  const shown = parts.filter((p) => p.count > 0);
  const lengths = shown.map((p) => (p.count / total) * CIRCUMFERENCE);
  const arcs = shown.map((p, i) => {
    const start = lengths.slice(0, i).reduce((sum, l) => sum + l, 0);
    // Round caps reach half the stroke past each end: shorten the arc so neighbours keep a gap.
    const drawn = Math.max(0.001, lengths[i] - STROKE - 2);
    return { ...p, drawn, offset: -(start + STROKE / 2 + 1) };
  });
  return (
    <section
      aria-labelledby={id}
      className={`${panelClass} ${hoverLiftClass} flex flex-col bg-[linear-gradient(165deg,#ffffff_30%,#fce9dc)] p-5 sm:col-span-2 sm:p-6 lg:col-span-4 lg:row-span-2 motion-safe:animate-[tile-in_0.45s_var(--ease-soft)_0.08s_both]`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="text-lg font-semibold text-ink">
          {t("admin.overview.reservations")}
        </h2>
        <span aria-hidden="true" className="grid size-10 place-items-center rounded-2xl bg-peach text-brand">
          <CalendarIcon className="size-5" />
        </span>
      </div>
      <div className="relative mx-auto my-6 grid size-56 place-items-center">
        <svg aria-hidden="true" viewBox="0 0 140 140" className="absolute inset-0 size-full -rotate-90">
          <circle cx="70" cy="70" r={R} fill="none" stroke="var(--color-cream)" strokeWidth={STROKE} />
          {arcs.map((arc) => (
            <circle
              key={arc.name}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              stroke={arc.color}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${arc.drawn} ${CIRCUMFERENCE}`}
              strokeDashoffset={arc.offset}
              className="motion-safe:animate-[ring_0.9s_var(--ease-soft)_both]"
            />
          ))}
        </svg>
        <div className="relative text-center">
          <p className="font-editorial text-5xl text-ink tabular-nums">{total}</p>
          <span className="mt-1 block text-sm text-ink-warm">{t("admin.overview.donutCaption")}</span>
        </div>
      </div>
      <Legend title={t("admin.overview.reservations")} parts={parts} total={total} swatches />
      <Link
        href={href("/admin/reservations")}
        className="mt-auto flex min-h-11 items-center justify-center gap-2 rounded-full border border-brand-deep/40 bg-white/70 px-4 text-sm font-semibold text-brand-deep transition-colors duration-200 hover:bg-brand-deep hover:text-white"
      >
        {t("admin.overview.openReservations")}
        <ArrowIcon className="size-4" />
      </Link>
    </section>
  );
}

type Waiting = ReturnType<typeof useResource<Awaited<ReturnType<typeof listAdminRestaurants>>>>;

/** The one deep-coloured tile: what needs an administrator now. White on #A94424 is 5.9:1. */
function Waiting({ resource }: { resource: Waiting }) {
  const { t, href } = useI18n();
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="relative isolate flex flex-col overflow-hidden rounded-3xl max-lg:order-first bg-[linear-gradient(135deg,#b44d2b,#a94424_45%,#8a3519)] p-5 text-white shadow-[0_18px_40px_-20px_rgb(169_68_36/0.9)] sm:col-span-2 sm:p-6 lg:col-span-8 motion-safe:animate-[tile-in_0.45s_var(--ease-soft)_0.12s_both]"
    >
      <span
        aria-hidden="true"
        className="absolute -top-16 -right-10 -z-10 size-56 rounded-full border-[28px] border-white/10"
      />
      <div>
        <h2 id={id} className="flex items-center gap-2 text-sm font-semibold text-white">
          <AlertIcon className="size-4" />
          {t("admin.overview.pending")}
        </h2>
        <p className="mt-1 text-sm text-white">{t("admin.overview.pendingNow")}</p>
      </div>
      <AdminLoaded resource={resource} skeleton={<span className="mt-4 block h-14 w-24 rounded-2xl bg-white/15" />}>
        {(page) => (
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <span className="flex items-end gap-4">
              <span className="font-editorial text-6xl leading-none tabular-nums">{page.totalElements}</span>
              <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-medium">
                {page.totalElements === 0 ? <CheckIcon className="size-4" /> : <AlertIcon className="size-4" />}
                {page.totalElements === 0 ? t("admin.overview.allClear") : t("admin.overview.needsReview")}
              </span>
            </span>
            {page.totalElements === 0 ? (
              <span className="text-sm">{t("admin.overview.nothingWaiting")}</span>
            ) : (
              <Link
                href={href("/admin/restaurants")}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-brand-deep shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-white"
              >
                {t("admin.overview.waiting", { count: page.totalElements })}
                <ArrowIcon className="size-4" />
              </Link>
            )}
          </div>
        )}
      </AdminLoaded>
    </section>
  );
}

function ReviewQueue({ resource }: { resource: Waiting }) {
  const { t, href, locale } = useI18n();
  return (
    <Panel
      title={t("admin.overview.queueTitle")}
      className="sm:col-span-2 lg:col-span-8"
      action={
        <Link
          href={href("/admin/restaurants")}
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-deep hover:underline"
        >
          {t("admin.overview.queueAll")}
          <ArrowIcon className="size-4" />
        </Link>
      }
    >
      <AdminLoaded resource={resource} skeleton={<SkeletonRows rows={3} />}>
        {(page) =>
          page.items.length === 0 ? (
            <EmptyState
              title={t("admin.overview.nothingWaiting")}
              body={t("admin.overview.queueEmptyBody")}
              icon={<CheckIcon className="size-6" />}
            />
          ) : (
            <ul className="space-y-2.5">
              {page.items.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-white/80 p-3 transition-colors duration-200 hover:border-coral hover:bg-[#fff6ef] sm:p-4"
                >
                  <Monogram name={r.name} />
                  <span className="min-w-[12rem] flex-1">
                    <span className="block font-semibold break-words text-ink">{r.name}</span>
                    <span className="block text-sm break-words text-ink-soft">
                      {[
                        r.province ? t(provinceKey(r.province.code)) : t("admin.restaurants.noLocation"),
                        r.owners.length === 0
                          ? t("admin.restaurants.noOwners")
                          : r.owners.map((o) => o.displayName).join(", "),
                        t("admin.overview.queueCreated", {
                          date: formatDateShort(localDateIn(r.createdAt, ZONE), locale),
                        }),
                      ].join(" · ")}
                    </span>
                  </span>
                  <RestaurantStatusBadge status={r.status} />
                  <Link href={href(`/admin/restaurants/${r.id}`)} className={adminButtonClass}>
                    <Named label={t("admin.overview.queueReview")} name={r.name} />
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </AdminLoaded>
    </Panel>
  );
}

const isAction = (value: string): value is keyof typeof en.admin.audit.actions =>
  Object.hasOwn(en.admin.audit.actions, value);

/** The newest entries of the audit log, as recorded; nothing is made up (CHORE-048). */
function RecentActivity({ refresh }: { refresh: number }) {
  const { t, href, locale } = useI18n();
  const events = useResource(() => listAuditEvents({ page: 0 }), `activity/${refresh}`);
  return (
    <Panel
      title={t("admin.overview.activityTitle")}
      className="sm:col-span-2 lg:col-span-4 lg:row-span-2"
      action={
        <Link
          href={href("/admin/audit")}
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-deep hover:underline"
        >
          {t("admin.overview.activityAll")}
          <ArrowIcon className="size-4" />
        </Link>
      }
    >
      <AdminLoaded resource={events} skeleton={<SkeletonRows rows={4} />}>
        {(page) =>
          page.items.length === 0 ? (
            <EmptyState title={t("admin.overview.activityEmpty")} icon={<HistoryIcon className="size-6" />} />
          ) : (
            <ol className="space-y-2.5">
              {page.items.slice(0, 6).map((event) => (
                <li
                  key={event.id}
                  className="flex gap-3 rounded-2xl border border-line bg-white/80 p-3 transition-colors duration-200 hover:border-coral"
                >
                  <Avatar name={event.actorName} />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold text-ink">
                      {isAction(event.action) ? t(`admin.audit.actions.${event.action}`) : event.action}
                    </span>
                    <span className="block break-words text-ink-soft">
                      {event.actorName} ({t(`account.roleName.${event.actorRole}`)})
                      {(event.restaurantName ?? event.targetName) && ` → ${event.restaurantName ?? event.targetName}`}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {formatDateTime(event.occurredAt, ZONE, locale)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )
        }
      </AdminLoaded>
    </Panel>
  );
}

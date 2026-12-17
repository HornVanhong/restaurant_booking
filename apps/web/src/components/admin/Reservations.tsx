"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";

import { validRange } from "@/components/owner/analyticsModel";
import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { CalendarIcon, CheckIcon, CloseIcon, SearchIcon, UsersIcon } from "@/components/icons";
import { Notice, useNotice } from "@/components/owner/Notice";
import { Named } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { SourceBadge } from "@/components/reservations/SourceBadge";
import { StatusBadge } from "@/components/reservations/StatusBadge";
import { Field } from "@/components/ui/Field";
import { cancelByAdmin, listAdminReservations, type AdminReservation } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import type { ReservationStatus } from "@/lib/api/types";
import { formatDateShort, formatTime, todayIn, zoneLabel } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Pager } from "./Pager";
import {
  adminButtonClass,
  adminDangerClass,
  AdminHeader,
  AdminLoaded,
  adminPrimaryClass,
  Avatar,
  Cell,
  EmptyState,
  ListCount,
  ListHead,
  panelClass,
  Row as ListRow,
  Rows,
} from "./ui";

/**
 * Below `md` a row is a two-column card; from `md` a table row of five columns, with the actions on a line of their own
 * under them; from 85 rem the actions get a column to the right, wide enough for both buttons on one line.
 */
const COLUMNS =
  "grid-cols-2 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.1fr)_minmax(0,1.75fr)_minmax(0,0.85fr)_minmax(0,1.1fr)] min-[85rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1.55fr)_minmax(0,0.85fr)_minmax(0,1.5fr)_19.5rem] min-[85rem]:gap-x-3";

/** The backend's own values (`ReservationStatus`); NO_SHOW is shown as "Missed" by the shared status names. */
const STATUSES: ReservationStatus[] = ["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
/** Decorative dot per status, the colour of its badge. The words carry the meaning. */
const DOT: Record<ReservationStatus, string> = {
  CONFIRMED: "bg-emerald-500",
  COMPLETED: "bg-stone-400",
  CANCELLED: "bg-red-500",
  NO_SHOW: "bg-amber-500",
};
const MAX_DAYS = 31;
/** The convention of the platform: a day starts and ends in Cambodia (as the date fields of the owner pages do). */
const TODAY_ZONE = "Asia/Phnom_Penh";

/** Compact controls: 40 px tall, with small labels. */
const toolbarFields =
  "[&_label]:text-xs [&_label]:font-semibold [&_label]:text-ink-warm [&_input]:min-h-10 [&_input]:rounded-full [&_input]:px-4 [&_input]:py-2 [&_input]:text-sm";
const clearClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-brand-deep transition duration-200 hover:bg-peach active:scale-[0.97] disabled:cursor-not-allowed disabled:text-ink-warm disabled:opacity-60 disabled:hover:bg-transparent";

export function Reservations() {
  const restaurantId = useSearchParams().get("restaurantId") ?? "";
  // A new filter from a link starts the page again.
  return <List key={restaurantId} initialRestaurant={restaurantId} />;
}

function List({ initialRestaurant }: { initialRestaurant: string }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState(() => {
    const today = todayIn(TODAY_ZONE);
    return { from: today, to: today, status: "" as ReservationStatus | "", restaurantId: initialRestaurant, page: 0 };
  });
  const [restaurantName, setRestaurantName] = useState("");
  const [typed, setTyped] = useState("");
  const [reference, setReference] = useState("");
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, page: 0, ...change }));
  const valid = validRange(filter.from, filter.to, MAX_DAYS);
  // While the dates are incomplete or out of range, the last valid list stays.
  const [applied, setApplied] = useState(filter);
  if (valid && applied !== filter) setApplied(filter);
  const list = useResource(
    async () => ({
      page: await listAdminReservations(
        reference ? { reference, page: applied.page } : { ...applied, status: applied.status || undefined },
      ),
      at: Date.now(),
    }),
    JSON.stringify([applied, reference]),
  );
  const { notice, succeed, fail } = useNotice();

  const today = todayIn(TODAY_ZONE);
  const dirty =
    filter.from !== today || filter.to !== today || filter.status !== "" || typed !== "" || reference !== "";
  /** Back to today, any status and no reference; a restaurant the list is narrowed to stays. */
  const clear = () => {
    setTyped("");
    setReference("");
    set({ from: today, to: today, status: "" });
  };

  return (
    <>
      <AdminHeader title={t("admin.nav.reservations")} description={t("admin.reservations.subtitle")} />
      <Toolbar
        filter={filter}
        valid={valid}
        typed={typed}
        dirty={dirty}
        onTyped={setTyped}
        onChange={set}
        onClear={clear}
        onSearch={() => {
          setReference(typed.trim());
          set({});
        }}
      />
      {filter.restaurantId && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {restaurantName && (
            <span className="rounded-full bg-peach px-3 py-1 font-medium text-brand-deep">
              {t("admin.reservations.restaurantFilter", { name: restaurantName })}
            </span>
          )}
          <button type="button" className={adminButtonClass} onClick={() => set({ restaurantId: "" })}>
            {t("admin.reservations.allRestaurants")}
          </button>
        </div>
      )}
      <Notice notice={notice} />
      <AdminLoaded resource={list} skeleton={<ReservationsSkeleton />}>
        {({ page, at }) => (
          <>
            {page.items.length === 0 ? (
              <EmptyState
                status
                title={t("admin.reservations.none")}
                body={dirty ? t("admin.reservations.noMatchBody") : t("admin.reservations.noneBody")}
                icon={<CalendarIcon className="size-6" />}
                action={
                  dirty ? (
                    <button type="button" className={`${adminButtonClass} mt-2 min-h-10 px-5`} onClick={clear}>
                      {t("admin.reservations.clear")}
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-3">
                <ListCount>{t("admin.reservations.count", { count: page.totalElements })}</ListCount>
                <div>
                  <ListHead
                    columns={COLUMNS}
                    lastClassName="hidden min-[85rem]:block text-right"
                    labels={[
                      t("admin.reservations.guest"),
                      t("admin.reservations.restaurant"),
                      t("admin.reservations.when"),
                      t("admin.reservations.party"),
                      t("admin.reservations.status"),
                      t("admin.actions"),
                    ]}
                  />
                  <Rows>
                    {page.items.map((reservation) => (
                      <Row
                        key={reservation.id}
                        reservation={reservation}
                        now={at}
                        onOnly={
                          filter.restaurantId || reference
                            ? undefined
                            : () => {
                                setRestaurantName(reservation.restaurant.name);
                                set({ restaurantId: reservation.restaurant.id });
                              }
                        }
                        onCancelled={() => {
                          succeed("admin.reservations.cancelled", { focus: true });
                          list.reload();
                        }}
                        onStale={() => {
                          fail("admin.changed", { focus: true });
                          list.reload();
                        }}
                      />
                    ))}
                  </Rows>
                </div>
              </div>
            )}
            <Pager
              page={page.page}
              totalPages={page.totalPages}
              go={(next) => setFilter((f) => ({ ...f, page: next }))}
            />
          </>
        )}
      </AdminLoaded>
    </>
  );
}

interface ToolbarProps {
  filter: { from: string; to: string; status: ReservationStatus | "" };
  valid: boolean;
  typed: string;
  dirty: boolean;
  onTyped: (value: string) => void;
  onChange: (change: { from?: string; to?: string; status?: ReservationStatus | "" }) => void;
  onClear: () => void;
  onSearch: () => void;
}

/** Dates, reference and buttons on one line from `lg`; the status chips on a line under them. */
function Toolbar({ filter, valid, typed, dirty, onTyped, onChange, onClear, onSearch }: ToolbarProps) {
  const { t } = useI18n();
  const groupId = useId();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
      noValidate
      className={`${panelClass} space-y-3.5 p-4 sm:px-5 ${toolbarFields}`}
    >
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 lg:grid-cols-[10.5rem_10.5rem_minmax(0,1fr)_auto] lg:items-start lg:gap-x-4">
        <Field
          label={t("admin.reservations.from")}
          type="date"
          value={filter.from}
          onChange={(e) => onChange({ from: e.target.value })}
        />
        <Field
          label={t("admin.reservations.to")}
          type="date"
          value={filter.to}
          onChange={(e) => onChange({ to: e.target.value })}
          error={valid ? undefined : t("admin.reservations.rangeError")}
        />
        <Field
          className="col-span-2 lg:col-span-1"
          label={t("admin.reservations.reference")}
          hint={t("admin.reservations.referenceHint")}
          maxLength={20}
          value={typed}
          onChange={(e) => onTyped(e.target.value)}
        />
        <div className="col-span-2 flex items-center gap-2 lg:col-span-1 lg:mt-[1.375rem]">
          <button type="submit" className={`${adminPrimaryClass} min-h-10 flex-1 px-6 lg:flex-none`}>
            <SearchIcon className="size-4" />
            {t("admin.reservations.find")}
          </button>
          <button type="button" className={clearClass} disabled={!dirty} onClick={onClear}>
            <CloseIcon className="size-4" />
            {t("admin.reservations.clear")}
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-labelledby={groupId}
        className="flex items-center gap-2 border-t border-line pt-3.5 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 max-sm:[scrollbar-width:none] sm:flex-wrap [&>*]:shrink-0"
      >
        <span id={groupId} className="mr-1 text-xs font-semibold text-ink-warm">
          {t("admin.reservations.status")}
        </span>
        <Chip active={filter.status === ""} onClick={() => onChange({ status: "" })}>
          {t("admin.reservations.all")}
        </Chip>
        {STATUSES.map((status) => (
          <Chip key={status} active={filter.status === status} dot={DOT[status]} onClick={() => onChange({ status })}>
            {t(`reservations.statusName.${status}`)}
          </Chip>
        ))}
      </div>
    </form>
  );
}

/** One of the status choices: a toggle, pressed while it is the filter. White on #A94424 is 5.9:1. */
function Chip({
  active,
  dot,
  onClick,
  children,
}: {
  active: boolean;
  dot?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition duration-200 active:scale-[0.97] ${
        active
          ? "border-brand-deep bg-brand-deep text-white shadow-[0_6px_14px_-8px_rgb(169_68_36/0.7)]"
          : "border-line bg-white text-ink hover:border-coral-mid hover:bg-peach hover:text-brand-deep"
      }`}
    >
      {active ? (
        <CheckIcon className="size-3.5" />
      ) : (
        dot && <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      )}
      {children}
    </button>
  );
}

/** Rows in the shape of the list, so nothing jumps when the answer arrives. The words are for screen readers. */
function ReservationsSkeleton() {
  const { t } = useI18n();
  return (
    <div aria-busy="true" className="space-y-3">
      <span className="sr-only">{t("common.loading")}</span>
      <span aria-hidden="true" className="block h-4 w-28 rounded-full bg-cream motion-safe:animate-pulse" />
      <div aria-hidden="true" className={`${panelClass} divide-y divide-line overflow-hidden`}>
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3 p-4 motion-safe:animate-pulse md:grid-cols-[2.25rem_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.6fr)_minmax(0,1fr)] md:gap-x-4"
          >
            <span className="size-9 rounded-full bg-peach/80" />
            <span className="h-3.5 w-2/3 rounded-full bg-cream" />
            <span className="hidden h-3.5 w-3/4 rounded-full bg-cream md:block" />
            <span className="hidden h-3.5 w-4/5 rounded-full bg-cream md:block" />
            <span className="hidden h-3.5 w-3/5 rounded-full bg-cream md:block" />
            <span className="hidden h-6 w-24 rounded-full bg-cream md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

interface RowProps {
  reservation: AdminReservation;
  /** When the list was loaded, in epoch milliseconds. */
  now: number;
  onOnly?: () => void;
  onCancelled: () => void;
  onStale: () => void;
}

function Row({ reservation: r, now, onOnly, onCancelled, onStale }: RowProps) {
  const { t, href, locale } = useI18n();
  const zone = r.restaurant.timeZone;
  const name = `${r.restaurant.name} ${formatTime(r.startsAt, zone)} ${r.guestName}`;
  const cancellable = r.status === "CONFIRMED" && new Date(r.startsAt).getTime() > now;
  return (
    <ListRow columns={COLUMNS} top>
      <div className="col-span-2 flex min-w-0 items-center gap-3 text-sm md:col-span-1">
        <Avatar name={r.guestName} />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold break-words text-ink">{r.guestName}</span>
            {r.source !== "ONLINE" && <SourceBadge source={r.source} />}
          </span>
          <span className="mt-1 flex items-center">
            <span className="sr-only">{t("booking.reference")}</span>
            <span className="rounded-md bg-cream px-1.5 py-0.5 font-mono text-xs font-semibold tracking-wide text-ink ring-1 ring-line">
              {r.reference}
            </span>
          </span>
        </span>
      </div>
      <Cell label={t("admin.reservations.restaurant")} className="col-span-2 md:col-span-1 md:pt-2">
        <Link
          href={href(`/admin/restaurants/${r.restaurant.id}`)}
          className="font-medium break-words text-brand-deep underline-offset-4 transition-colors hover:underline"
        >
          {r.restaurant.name}
        </Link>
      </Cell>
      <Cell label={t("admin.reservations.when")} className="md:pt-2">
        <span className="block font-medium">{formatDateShort(r.localDate, locale)}</span>
        <span className="block text-ink-warm tabular-nums md:whitespace-nowrap">
          {formatTime(r.startsAt, zone)}–{formatTime(r.endsAt, zone)} ({zoneLabel(zone, new Date(r.startsAt))})
        </span>
      </Cell>
      <Cell label={t("admin.reservations.party")} className="md:pt-2">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <UsersIcon className="size-4 shrink-0 text-brand" />
          {t("booking.people", { count: r.partySize })}
        </span>
      </Cell>
      <Cell label={t("admin.reservations.status")} className="col-span-2 md:col-span-1 md:pt-0.5">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 md:flex-col md:items-start md:gap-1.5">
          <StatusBadge status={r.status} />
          {r.status === "CANCELLED" && r.cancelledBy && (
            <span className="text-xs text-ink-warm">{t(`admin.reservations.cancelledBy.${r.cancelledBy}`)}</span>
          )}
        </span>
      </Cell>
      {(cancellable || onOnly) && (
        <div className="col-span-2 flex flex-wrap gap-2 border-t border-line/70 pt-3 max-md:[&>button]:flex-1 max-[24rem]:flex-col max-[24rem]:[&>button]:flex-none md:col-span-full md:justify-end min-[85rem]:col-span-1 min-[85rem]:flex-nowrap min-[85rem]:border-0 min-[85rem]:pt-0 min-[85rem]:[&_button]:px-3 min-[85rem]:[&_button]:whitespace-nowrap">
          {cancellable && (
            <ConfirmDialog
              trigger={<Named label={t("admin.reservations.cancel")} name={name} />}
              triggerClassName={adminDangerClass}
              title={t("admin.reservations.cancelTitle")}
              confirmLabel={t("admin.reservations.cancel")}
              keepLabel={t("admin.reservations.keep")}
              reason={{
                label: t("admin.reservations.cancelReason"),
                hint: t("admin.reservations.cancelHint"),
                error: t("admin.reservations.reasonRequired"),
              }}
              onConfirm={async (reason) => {
                try {
                  await cancelByAdmin(r.id, reason);
                  return onCancelled;
                } catch (err) {
                  if (err instanceof ApiError && err.status === 409) return onStale;
                  throw err;
                }
              }}
            />
          )}
          {onOnly && (
            <button type="button" className={`${adminButtonClass} max-md:min-h-11`} onClick={onOnly}>
              <Named label={t("admin.reservations.onlyRestaurant")} name={name} />
            </button>
          )}
        </div>
      )}
    </ListRow>
  );
}

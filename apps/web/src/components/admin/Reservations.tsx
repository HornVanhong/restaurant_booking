"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { validRange } from "@/components/owner/analyticsModel";
import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { CalendarIcon, SearchIcon } from "@/components/icons";
import { Notice, useNotice } from "@/components/owner/Notice";
import { dangerButtonClass, Named } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { SourceBadge } from "@/components/reservations/SourceBadge";
import { StatusBadge } from "@/components/reservations/StatusBadge";
import { Field, SelectField } from "@/components/ui/Field";
import { cancelByAdmin, listAdminReservations, type AdminReservation } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import type { ReservationStatus } from "@/lib/api/types";
import { formatDateShort, formatTime, todayIn, zoneLabel } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Pager } from "./Pager";
import {
  adminButtonClass,
  AdminHeader,
  AdminLoaded,
  Avatar,
  Cell,
  EmptyState,
  ListCount,
  ListHead,
  Row as ListRow,
  Rows,
  toolbarClass,
  toolbarSubmitClass,
} from "./ui";

const COLUMNS =
  "md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,1.3fr)] min-[85rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1.1fr)_minmax(0,1.55fr)_minmax(0,0.75fr)_minmax(0,1.6fr)_19.5rem]";

const STATUSES: ReservationStatus[] = ["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
const MAX_DAYS = 31;

export function Reservations() {
  const restaurantId = useSearchParams().get("restaurantId") ?? "";
  // A new filter from a link starts the page again.
  return <List key={restaurantId} initialRestaurant={restaurantId} />;
}

function List({ initialRestaurant }: { initialRestaurant: string }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState(() => {
    const today = todayIn("Asia/Phnom_Penh");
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

  return (
    <>
      <AdminHeader title={t("admin.nav.reservations")} description={t("admin.reservations.subtitle")} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setReference(typed.trim());
          set({});
        }}
        noValidate
        className={toolbarClass}
      >
        <Field
          label={t("admin.reservations.from")}
          type="date"
          value={filter.from}
          onChange={(e) => set({ from: e.target.value })}
        />
        <Field
          label={t("admin.reservations.to")}
          type="date"
          value={filter.to}
          onChange={(e) => set({ to: e.target.value })}
          error={valid ? undefined : t("admin.reservations.rangeError")}
        />
        <SelectField
          label={t("admin.reservations.status")}
          value={filter.status}
          onChange={(e) => set({ status: e.target.value as ReservationStatus | "" })}
        >
          <option value="">{t("admin.reservations.all")}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`reservations.statusName.${s}`)}
            </option>
          ))}
        </SelectField>
        <Field
          label={t("admin.reservations.reference")}
          hint={t("admin.reservations.referenceHint")}
          maxLength={20}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button type="submit" className={toolbarSubmitClass}>
          <SearchIcon className="size-4" />
          {t("admin.reservations.find")}
        </button>
      </form>
      {filter.restaurantId && (
        <p className="flex flex-wrap items-center gap-3 text-sm">
          {restaurantName && (
            <span className="rounded-full bg-peach px-3 py-1 font-medium text-brand-deep">
              {t("admin.reservations.restaurantFilter", { name: restaurantName })}
            </span>
          )}
          <button type="button" className={adminButtonClass} onClick={() => set({ restaurantId: "" })}>
            {t("admin.reservations.allRestaurants")}
          </button>
        </p>
      )}
      <Notice notice={notice} />
      <AdminLoaded resource={list}>
        {({ page, at }) => (
          <>
            {page.items.length === 0 ? (
              <EmptyState status title={t("admin.reservations.none")} icon={<CalendarIcon className="size-6" />} />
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
      <div className="flex min-w-0 items-center gap-3 text-sm">
        <Avatar name={r.guestName} />
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold break-words text-ink">{r.guestName}</span>
            {r.source !== "ONLINE" && <SourceBadge source={r.source} />}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
            <span className="md:sr-only">{t("booking.reference")}</span>
            <span className="rounded-md bg-canvas px-1.5 py-0.5 font-mono font-semibold tracking-wide text-ink ring-1 ring-line">
              {r.reference}
            </span>
          </span>
        </span>
      </div>
      <Cell label={t("admin.reservations.restaurant")} className="md:pt-2">
        <Link
          href={href(`/admin/restaurants/${r.restaurant.id}`)}
          className="font-medium break-words text-brand-deep underline-offset-4 hover:underline"
        >
          {r.restaurant.name}
        </Link>
      </Cell>
      <Cell label={t("admin.reservations.when")} className="md:pt-2">
        <span className="block font-medium">{formatDateShort(r.localDate, locale)}</span>
        <span className="block text-ink-soft tabular-nums">
          {formatTime(r.startsAt, zone)}–{formatTime(r.endsAt, zone)} ({zoneLabel(zone, new Date(r.startsAt))})
        </span>
      </Cell>
      <Cell label={t("admin.reservations.party")} className="md:pt-2">
        {t("booking.people", { count: r.partySize })}
      </Cell>
      <Cell label={t("admin.reservations.status")} className="md:pt-0.5">
        <StatusBadge status={r.status} />
        {r.status === "CANCELLED" && r.cancelledBy && (
          <span className="mt-1.5 block text-xs text-ink-warm">
            {t(`admin.reservations.cancelledBy.${r.cancelledBy}`)}
          </span>
        )}
      </Cell>
      <div className="flex flex-wrap gap-2 md:col-span-full min-[85rem]:col-span-1 min-[85rem]:pt-px min-[85rem]:flex-nowrap min-[85rem]:justify-end min-[85rem]:[&_button]:whitespace-nowrap">
        {cancellable && (
          <ConfirmDialog
            trigger={<Named label={t("admin.reservations.cancel")} name={name} />}
            triggerClassName={dangerButtonClass}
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
          <button type="button" className={adminButtonClass} onClick={onOnly}>
            <Named label={t("admin.reservations.onlyRestaurant")} name={name} />
          </button>
        )}
      </div>
    </ListRow>
  );
}

"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { listRestaurantReservations, listTables } from "@/lib/api/owner";
import type { ReservationStatus } from "@/lib/api/types";
import { todayIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { validRange } from "./analyticsModel";
import { Loaded } from "./Loaded";
import { Disclosure } from "./Disclosure";
import { Notice, useNotice } from "./Notice";
import { OwnerBookingForm } from "./OwnerBookingForm";
import { ReservationRow } from "./ReservationRow";
import { smallButtonClass } from "./ui";
import { useResource } from "./useResource";

const STATUSES: ReservationStatus[] = ["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
const MAX_DAYS = 31;

interface Props {
  restaurantId: string;
  timeZone: string;
  /** Owner bookings (FR-034) can be entered only for a published restaurant. */
  bookable: boolean;
}

export function Reservations({ restaurantId, timeZone, bookable }: Props) {
  const { t } = useI18n();
  // `?date=` opens one day, as the link in a Telegram alert does (SPEC-011 §2.5).
  const asked = useSearchParams().get("date");
  const [filter, setFilter] = useState(() => {
    const day = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : todayIn(timeZone);
    return { from: day, to: day, status: "" as ReservationStatus | "", page: 0 };
  });
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, page: 0, ...change }));
  const valid = validRange(filter.from, filter.to, MAX_DAYS);
  // While the dates are incomplete or out of range, the last valid list stays.
  const [applied, setApplied] = useState(filter);
  if (valid && applied !== filter) setApplied(filter);

  const list = useResource(
    async () => ({
      page: await listRestaurantReservations(restaurantId, { ...applied, status: applied.status || undefined }),
      at: Date.now(),
    }),
    JSON.stringify(applied),
  );
  const { notice, succeed, fail } = useNotice();
  const { reload } = list;
  const tables = useResource(() => (bookable ? listTables(restaurantId) : Promise.resolve([])), restaurantId);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  return (
    <>
      {bookable && (
        <Disclosure trigger={t("owner.booking.open")} triggerClassName={smallButtonClass}>
          {(close) => (
            <OwnerBookingForm
              restaurantId={restaurantId}
              timeZone={timeZone}
              tables={tables.data ?? []}
              onClose={close}
              onCreated={(created) => {
                close();
                succeed("owner.booking.saved", { values: { reference: created.reference }, focus: true });
                // Show the day of the new booking, so it is in the list.
                setFilter({ from: created.localDate, to: created.localDate, status: "", page: 0 });
                reload();
              }}
            />
          )}
        </Disclosure>
      )}
      <form onSubmit={(e) => e.preventDefault()} noValidate className="flex flex-wrap items-end gap-3">
        <Field
          label={t("owner.reservations.from")}
          type="date"
          value={filter.from}
          onChange={(e) => set({ from: e.target.value })}
        />
        <Field
          label={t("owner.reservations.to")}
          type="date"
          value={filter.to}
          onChange={(e) => set({ to: e.target.value })}
          error={valid ? undefined : t("owner.reservations.rangeError")}
        />
        <SelectField
          label={t("owner.reservations.status")}
          value={filter.status}
          onChange={(e) => set({ status: e.target.value as ReservationStatus | "" })}
        >
          <option value="">{t("owner.reservations.all")}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`reservations.statusName.${s}`)}
            </option>
          ))}
        </SelectField>
        <Button type="button" variant="secondary" onClick={reload}>
          {t("owner.reservations.refresh")}
        </Button>
      </form>
      <Notice notice={notice} />
      <Loaded resource={list}>
        {({ page, at }) => (
          <>
            {page.items.length === 0 ? (
              <p>{t("owner.reservations.none")}</p>
            ) : (
              <>
                <p className="text-sm text-stone-600">
                  {t("owner.reservations.count", { count: page.totalElements })}
                </p>
                <ul className="space-y-3">
                  {page.items.map((reservation) => (
                    <ReservationRow
                      key={reservation.id}
                      restaurantId={restaurantId}
                      timeZone={timeZone}
                      reservation={reservation}
                      now={at}
                      onChanged={(_, message) => {
                        succeed(message, { focus: true });
                        reload();
                      }}
                      onStale={() => {
                        fail("owner.reservations.changed", { focus: true });
                        reload();
                      }}
                    />
                  ))}
                </ul>
              </>
            )}
            {/* Also on an emptied later page, so there is a way back. */}
            {(page.totalPages > 1 || page.page > 0) && (
              <nav aria-label={t("common.pagination")} className="flex items-center justify-center gap-4">
                {page.page > 0 && (
                  <button type="button" className={smallButtonClass} onClick={() => set({ page: page.page - 1 })}>
                    {t("common.previous")}
                  </button>
                )}
                <span aria-current="page">
                  {t("common.pageOf", { page: page.page + 1, total: Math.max(page.totalPages, 1) })}
                </span>
                {page.page + 1 < page.totalPages && (
                  <button type="button" className={smallButtonClass} onClick={() => set({ page: page.page + 1 })}>
                    {t("common.next")}
                  </button>
                )}
              </nav>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}

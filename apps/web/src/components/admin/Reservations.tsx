"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { validRange } from "@/components/owner/analyticsModel";
import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { Loaded } from "@/components/owner/Loaded";
import { Notice, useNotice } from "@/components/owner/Notice";
import { dangerButtonClass, Named, PageTitle, smallButtonClass } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { SourceBadge } from "@/components/reservations/SourceBadge";
import { StatusBadge } from "@/components/reservations/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { cancelByAdmin, listAdminReservations, type AdminReservation } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import type { ReservationStatus } from "@/lib/api/types";
import { formatDate, formatTime, todayIn, zoneLabel } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Pager } from "./Pager";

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
      <PageTitle>{t("admin.nav.reservations")}</PageTitle>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setReference(typed.trim());
          set({});
        }}
        noValidate
        className="flex flex-wrap items-end gap-3"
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
        <Button type="submit" variant="secondary">
          {t("admin.reservations.find")}
        </Button>
      </form>
      {filter.restaurantId && (
        <p className="flex flex-wrap items-center gap-3">
          {restaurantName && <span>{t("admin.reservations.restaurantFilter", { name: restaurantName })}</span>}
          <button type="button" className={smallButtonClass} onClick={() => set({ restaurantId: "" })}>
            {t("admin.reservations.allRestaurants")}
          </button>
        </p>
      )}
      <Notice notice={notice} />
      <Loaded resource={list}>
        {({ page, at }) => (
          <>
            <p role="status" className="text-sm text-stone-600">
              {page.items.length === 0
                ? t("admin.reservations.none")
                : t("admin.reservations.count", { count: page.totalElements })}
            </p>
            <ul className="space-y-3">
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
            </ul>
            <Pager page={page.page} totalPages={page.totalPages} go={(next) => setFilter((f) => ({ ...f, page: next }))} />
          </>
        )}
      </Loaded>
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
    <li className={`${cardClass} space-y-2`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Link href={href(`/admin/restaurants/${r.restaurant.id}`)} className={`${textLinkClass} break-words`}>
          {r.restaurant.name}
        </Link>
        <StatusBadge status={r.status} />
      </div>
      <p className="font-display text-lg">
        {formatDate(r.localDate, locale)}, {formatTime(r.startsAt, zone)}–{formatTime(r.endsAt, zone)}{" "}
        <span className="text-sm text-stone-600">({zoneLabel(zone, new Date(r.startsAt))})</span>
      </p>
      <p className="flex flex-wrap gap-x-4 break-words">
        <span className="font-medium">{r.guestName}</span>
        {r.source !== "ONLINE" && <SourceBadge source={r.source} />}
        <span>{t("booking.people", { count: r.partySize })}</span>
        <span className="text-stone-600">
          {t("booking.reference")} {r.reference}
        </span>
      </p>
      {r.status === "CANCELLED" && r.cancelledBy && (
        <p className="text-sm text-stone-600">{t(`admin.reservations.cancelledBy.${r.cancelledBy}`)}</p>
      )}
      <div className="flex flex-wrap gap-2">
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
          <button type="button" className={smallButtonClass} onClick={onOnly}>
            <Named label={t("admin.reservations.onlyRestaurant")} name={name} />
          </button>
        )}
      </div>
    </li>
  );
}

"use client";

import { SourceBadge } from "@/components/reservations/SourceBadge";
import { StatusBadge } from "@/components/reservations/StatusBadge";
import { cardClass } from "@/components/ui/styles";
import { ApiError } from "@/lib/api/errors";
import { cancelByRestaurant, completeReservation, markNoShow } from "@/lib/api/owner";
import type { OwnerReservation } from "@/lib/api/types";
import { formatDate, formatTime } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { ConfirmDialog } from "./ConfirmDialog";
import { dangerButtonClass, Named, smallButtonClass } from "./ui";

interface Props {
  restaurantId: string;
  timeZone: string;
  reservation: OwnerReservation;
  /** When the list was loaded, in epoch milliseconds: decides which actions are offered. The API decides for real. */
  now: number;
  onChanged: (updated: OwnerReservation, message: MessageKey) => void;
  /** The reservation changed somewhere else. */
  onStale: () => void;
}

export function ReservationRow({ restaurantId, timeZone, reservation: r, now, onChanged, onStale }: Props) {
  const { t, locale } = useI18n();
  const started = new Date(r.startsAt).getTime() <= now;
  const name = `${formatTime(r.startsAt, timeZone)} ${r.guest.name}`;

  async function act(work: () => Promise<OwnerReservation>, message: MessageKey) {
    try {
      const updated = await work();
      return () => onChanged(updated, message);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) return onStale;
      throw err;
    }
  }

  return (
    <li className={`${cardClass} space-y-2 border-l-4 border-l-orange-500`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-display text-lg">
          {formatDate(r.localDate, locale)}, {formatTime(r.startsAt, timeZone)}–{formatTime(r.endsAt, timeZone)}
        </p>
        <StatusBadge status={r.status} />
      </div>
      <p className="flex flex-wrap gap-x-4">
        <span>{t("booking.people", { count: r.partySize })}</span>
        <span>{t("owner.reservations.table", { label: r.table.label })}</span>
      </p>
      <p className="flex flex-wrap gap-x-4 break-words">
        <span className="font-medium">{r.guest.name}</span>
        {r.source !== "ONLINE" && <SourceBadge source={r.source} />}
        {r.guest.phone ? (
          <a href={`tel:${r.guest.phone}`} className="underline">
            {r.guest.phone}
          </a>
        ) : (
          <span className="text-stone-600">{t("owner.reservations.noPhone")}</span>
        )}
      </p>
      {r.notes && <p className="text-sm break-words text-stone-700">{r.notes}</p>}
      {r.status === "CANCELLED" && r.cancelledBy && (
        <p className="text-sm text-stone-600">
          {t(`owner.reservations.cancelledBy.${r.cancelledBy}`)}
          {r.cancellationReason ? `: ${r.cancellationReason}` : ""}
        </p>
      )}
      <p className="text-sm text-stone-600">
        {t("booking.reference")} {r.reference}
      </p>
      {r.status === "CONFIRMED" && (
        <div className="flex flex-wrap gap-2">
          {started ? (
            <>
              <ConfirmDialog
                trigger={<Named label={t("owner.reservations.complete")} name={name} />}
                triggerClassName={smallButtonClass}
                title={t("owner.reservations.completeTitle")}
                body={t("owner.reservations.final")}
                confirmLabel={t("owner.reservations.complete")}
                onConfirm={() =>
                  act(() => completeReservation(restaurantId, r.id), "owner.reservations.completed")
                }
              />
              <ConfirmDialog
                trigger={<Named label={t("owner.reservations.noShow")} name={name} />}
                triggerClassName={smallButtonClass}
                title={t("owner.reservations.noShowTitle")}
                body={t("owner.reservations.final")}
                confirmLabel={t("owner.reservations.noShow")}
                onConfirm={() => act(() => markNoShow(restaurantId, r.id), "owner.reservations.markedNoShow")}
              />
            </>
          ) : (
            <ConfirmDialog
              trigger={<Named label={t("owner.reservations.cancel")} name={name} />}
              triggerClassName={dangerButtonClass}
              title={t("owner.reservations.cancelTitle")}
              confirmLabel={t("owner.reservations.cancel")}
              keepLabel={t("owner.reservations.keep")}
              reason={{
                label: t("owner.reservations.cancelReason"),
                hint: t("owner.reservations.cancelHint"),
                error: t("owner.reservations.reasonRequired"),
              }}
              onConfirm={(reason) =>
                act(() => cancelByRestaurant(restaurantId, r.id, reason), "owner.reservations.cancelled")
              }
            />
          )}
        </div>
      )}
    </li>
  );
}

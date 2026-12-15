"use client";

import Link from "next/link";

import { provinceKey } from "@/components/discovery/options";
import { ArrowIcon, CalendarIcon, ClockIcon, MapPinIcon, PhoneIcon, PlateIcon, UserIcon } from "@/components/icons";
import type { Reservation } from "@/lib/api/types";
import { formatDate, formatMonthShort, formatTime } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { CancelDialog } from "./CancelDialog";
import { StatusBadge } from "./StatusBadge";
import { useRestaurantInfo } from "./useRestaurantInfo";

interface Props {
  reservation: Reservation;
  /** Position in the list, for the staggered entrance. */
  index?: number;
  /** Given on the reservations page only: it adds the cancel action to a cancellable reservation. */
  onCancelled?: (reservation: Reservation) => void;
  onStale?: (message: MessageKey) => void;
}

const actionClass =
  "inline-flex min-h-10 whitespace-nowrap items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition duration-300 ease-(--ease-soft)";

/**
 * A reservation as a card: the restaurant's photo with the date on it, the details in the middle and the status and
 * actions on the right (below on phones). The photo and place come from the restaurant's public page; the card is
 * complete without them. Only actions the backend allows are shown: cancel when `cancellable`, and a phone link when
 * the restaurant has published a number. There is no change-booking action because the API has none.
 */
export function ReservationItem({ reservation: r, index = 0, onCancelled, onStale }: Props) {
  const { locale, t, href } = useI18n();
  const info = useRestaurantInfo(r.restaurant.slug);
  const place = [info?.locality, info?.provinceCode ? t(provinceKey(info.provinceCode)) : null]
    .filter((part, i, all) => part && all.indexOf(part) === i)
    .join(", ");
  const inactive = r.status !== "CONFIRMED";
  return (
    // The card lays itself out by its own width (container queries), not the screen's: the same card sits in a wide
    // list on one page and beside a sidebar on another.
    <li className="@container motion-pop" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
      <div className="group/card flex flex-col gap-4 rounded-3xl border border-[#eae6e1] bg-white p-3 shadow-card transition duration-300 ease-(--ease-soft) hover:-translate-y-1 hover:border-orange-200 hover:shadow-lift @xl:flex-row @xl:gap-5 @xl:p-4">
        <div className="relative h-44 w-full shrink-0 overflow-hidden rounded-2xl bg-stone-100 @xl:h-40 @xl:w-44 @xl:self-start">
          {info?.image ? (
            // Served by the API at its stored size; next/image would only add a second proxy hop.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={info.image.url}
              alt={info.image.altText ?? ""}
              loading="lazy"
              className={`absolute inset-0 size-full object-cover transition-transform duration-700 ease-(--ease-soft) group-hover/card:scale-110 ${
                inactive ? "grayscale-[35%]" : ""
              }`}
            />
          ) : (
            <div
              aria-hidden="true"
              className={`absolute inset-0 flex items-center justify-center bg-linear-to-br from-orange-50 to-stone-100 text-orange-300 ${
                info === undefined ? "motion-safe:animate-pulse" : ""
              }`}
            >
              <PlateIcon className="size-12" />
            </div>
          )}
          <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-stone-950/30 via-transparent to-transparent" />
          {/* A quiet date chip: month over day. The full date is written out in the details beside it. */}
          <div
            aria-hidden="true"
            className="absolute top-2.5 left-2.5 flex min-w-14 flex-col items-center rounded-xl bg-white/95 px-3 py-1.5 text-center shadow-md backdrop-blur-sm"
          >
            <span className="text-[0.7rem] leading-tight font-bold tracking-wide text-orange-800 uppercase">
              {formatMonthShort(r.localDate, locale)}
            </span>
            <span className="font-display text-2xl leading-none text-stone-900 tabular-nums">{Number(r.localDate.slice(8))}</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-4 px-1.5 pb-1.5 @xl:p-0 @3xl:flex-row @3xl:gap-6">
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl leading-snug tracking-tight break-words @3xl:text-2xl">
              <Link href={href(`/restaurants/${r.restaurant.slug}`)} className="hover:text-orange-800 hover:underline">
                {r.restaurant.name}
              </Link>
            </p>
            {place && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
                <MapPinIcon className="size-4 shrink-0 text-stone-500" />
                <span className="min-w-0 break-words">{place}</span>
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-stone-900">
              <div className="flex basis-full items-center gap-2.5">
                <CalendarIcon className="size-5 shrink-0 text-orange-700" />
                <p className="font-semibold">{formatDate(r.localDate, locale)}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <ClockIcon className="size-5 shrink-0 text-orange-700" />
                <p>{formatTime(r.startsAt, r.restaurant.timeZone)}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <UserIcon className="size-5 shrink-0 text-orange-700" />
                <p>{t("booking.people", { count: r.partySize })}</p>
              </div>
            </div>
            <p className="mt-3 inline-block rounded-lg bg-stone-100 px-2.5 py-1 text-xs text-stone-700">
              {t("booking.reference")} <span className="font-mono font-semibold text-stone-900">{r.reference}</span>
            </p>
          </div>

          {/* Status and actions: a row under the details in a narrow card, a column of its own in a wide one. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#eae6e1] pt-3 @3xl:w-64 @3xl:shrink-0 @3xl:flex-col @3xl:items-stretch @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-6">
            <div className="@3xl:self-start">
              <StatusBadge status={r.status} />
            </div>
            <div className="flex flex-wrap gap-2 max-@3xl:ml-auto @3xl:mt-auto @3xl:flex-col">
              <Link
                href={href(`/account/reservations/${r.id}`)}
                className={`${actionClass} group/view bg-orange-700 text-white shadow-sm hover:bg-orange-800 hover:shadow-md`}
              >
                {t("reservations.viewShort")} <span className="sr-only">{r.reference}</span>
                <ArrowIcon className="size-4 transition-transform duration-300 group-hover/view:translate-x-0.5" />
              </Link>
              {onCancelled && onStale && r.cancellable && (
                <CancelDialog
                  reservationId={r.id}
                  reference={r.reference}
                  onCancelled={onCancelled}
                  onStale={onStale}
                  buttonClassName={`${actionClass} border border-red-300 bg-white text-red-800 hover:bg-red-50`}
                />
              )}
              {r.status === "CONFIRMED" && info?.phone && (
                <a href={`tel:${info.phone}`} className={`${actionClass} whitespace-normal text-stone-800 hover:bg-stone-100`}>
                  <PhoneIcon className="size-4" />
                  {t("reservations.call", { phone: info.phone })}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

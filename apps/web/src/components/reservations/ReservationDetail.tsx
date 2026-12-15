"use client";

import { BookingSteps } from "@/components/booking/BookingSteps";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { RequireRole } from "@/components/auth/RequireRole";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { getMyReservation, getRestaurant } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import type { Reservation } from "@/lib/api/types";
import { formatDate, formatDateTime, formatTime, zoneLabel } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { CancelDialog } from "./CancelDialog";
import { StatusBadge } from "./StatusBadge";

export function ReservationDetail() {
  return (
    <RequireRole roles={["CUSTOMER"]}>
      <DetailContent />
    </RequireRole>
  );
}

function DetailContent() {
  const { t, href } = useI18n();
  const { id } = useParams<{ id: string }>();
  const created = useSearchParams().get("created") === "1";
  const [loaded, setLoaded] = useState<{ id: string; reservation?: Reservation; error?: MessageKey } | null>(null);
  const [reload, setReload] = useState(0);
  const [announcement, setAnnouncement] = useState<{ message: MessageKey; error?: boolean } | null>(null);
  const announcementRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let stale = false;
    getMyReservation(id)
      .then((reservation) => !stale && setLoaded({ id, reservation }))
      .catch((err: unknown) => {
        const notFound = err instanceof ApiError && (err.status === 404 || err.status === 400);
        if (!stale) setLoaded({ id, error: notFound ? "reservations.notFound" : errorMessageKey(err) });
      });
    return () => {
      stale = true;
    };
  }, [id, reload]);

  useEffect(() => {
    if (announcement) announcementRef.current?.focus();
  }, [announcement]);

  const onStale = useCallback((message: MessageKey) => {
    setAnnouncement({ message, error: true });
    setReload((n) => n + 1);
  }, []);

  const current = loaded?.id === id ? loaded : null;
  const r = current?.reservation;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl tracking-tight">{t("reservations.detailTitle")}</h1>
      {announcement && (
        <p
          ref={announcementRef}
          tabIndex={-1}
          role={announcement.error ? "alert" : "status"}
          className="mt-4 rounded-xl border border-l-4 border-stone-300 border-l-stone-700 bg-white px-4 py-3"
        >
          {t(announcement.message)}
        </p>
      )}
      {current?.error ? (
        <p role="alert" className="mt-6">
          {t(current.error)}
        </p>
      ) : !r ? (
        <p aria-busy="true" className="mt-6">
          {t("common.loading")}
        </p>
      ) : (
        <>
          {created && r.status === "CONFIRMED" && <ConfirmedBanner reference={r.reference} />}
          <Details reservation={r} />
          <div className="mt-6">
            {r.cancellable ? (
              <CancelDialog
                reservationId={r.id}
                onCancelled={(updated) => {
                  setLoaded({ id, reservation: updated });
                  setAnnouncement({ message: "reservations.cancelled" });
                }}
                onStale={onStale}
              />
            ) : r.status === "CONFIRMED" ? (
              <DeadlinePassed slug={r.restaurant.slug} />
            ) : null}
          </div>
        </>
      )}
      <p className="mt-8">
        <Link href={href("/account/reservations")} className={textLinkClass}>
          {t("reservations.back")}
        </Link>
      </p>
    </div>
  );
}

function ConfirmedBanner({ reference }: { reference: string }) {
  const { t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <>
      <div className="mt-4">
        <BookingSteps current={3} />
      </div>
      <div
        role="status"
        className="mt-4 rounded-2xl border border-l-4 border-emerald-200 border-l-emerald-700 bg-emerald-50 px-5 py-4"
      >
        <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold text-emerald-900">
          {t("booking.confirmed")}
        </h2>
        <p className="mt-2">
          {t("booking.reference")}:{" "}
          <strong className="inline-block rounded-lg border border-emerald-300 bg-white px-2.5 py-0.5 font-mono text-lg tracking-wider break-all">
            {reference}
          </strong>
        </p>
      </div>
    </>
  );
}

function Details({ reservation: r }: { reservation: Reservation }) {
  const { locale, t, href } = useI18n();
  const zone = r.restaurant.timeZone;
  const rows: [string, React.ReactNode][] = [
    [
      t("booking.restaurantLabel"),
      <Link key="r" href={href(`/restaurants/${r.restaurant.slug}`)} className={textLinkClass}>
        {r.restaurant.name}
      </Link>,
    ],
    [t("reservations.status"), <StatusBadge key="s" status={r.status} />],
    [
      t("booking.when"),
      `${formatDate(r.localDate, locale)}, ${formatTime(r.startsAt, zone)} (${zoneLabel(zone, new Date(r.startsAt))})`,
    ],
    [t("booking.party"), t("booking.people", { count: r.partySize })],
    [
      t("booking.reference"),
      <span key="ref" className="font-mono tracking-wider">
        {r.reference}
      </span>,
    ],
  ];
  if (r.notes) rows.push([t("reservations.notes"), r.notes]);
  if (r.status === "CONFIRMED") rows.push([t("reservations.deadline"), formatDateTime(r.cancellationDeadline, zone, locale)]);
  if (r.cancelledBy) rows.push([t("reservations.cancelledBy"), t(`reservations.cancelledByName.${r.cancelledBy}`)]);
  if (r.cancellationReason) rows.push([t("reservations.reason"), r.cancellationReason]);

  return (
    <dl className={`${cardClass} mt-6 grid gap-4 sm:grid-cols-2`}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-stone-600">{label}</dt>
          <dd className="mt-0.5 font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DeadlinePassed({ slug }: { slug: string }) {
  const { t } = useI18n();
  const [phone, setPhone] = useState<string | null>(null);
  useEffect(() => {
    let stale = false;
    // The restaurant may no longer be public; then there is simply no phone link.
    getRestaurant(slug)
      .then((restaurant) => !stale && setPhone(restaurant.phone))
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [slug]);
  return (
    <p>
      {t("reservations.deadlinePassed")}{" "}
      {phone && (
        <a href={`tel:${phone}`} className={textLinkClass}>
          {t("reservations.call", { phone })}
        </a>
      )}
    </p>
  );
}

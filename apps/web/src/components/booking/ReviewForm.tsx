"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { cardClass, controlClass, textLinkClass } from "@/components/ui/styles";
import { createReservation } from "@/lib/api/booking";
import { errorMessageKey, fieldErrorKeys } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import type { RestaurantDetail } from "@/lib/api/types";
import { formatDate, formatDateTime, formatTime, zoneLabel } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { newIdempotencyKey } from "./idempotency";

const MAX_NOTES = 500;

interface Props {
  restaurant: RestaurantDetail;
  date: string;
  partySize: number;
  startsAt: string;
}

export function ReviewForm({ restaurant, date, partySize, startsAt }: Props) {
  const { locale, t, href } = useI18n();
  const router = useRouter();
  const notesId = useId();
  const [openedAt] = useState(() => Date.now());
  const [notes, setNotes] = useState("");
  const [notesError, setNotesError] = useState<MessageKey | null>(null);
  const [error, setError] = useState<{ message: MessageKey; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const submission = useRef<{ fingerprint: string; key: string } | null>(null);
  const notesInput = useRef<HTMLTextAreaElement>(null);

  const zone = restaurant.timeZone;
  const deadline = new Date(Date.parse(startsAt) - restaurant.booking.customerCancelCutoffMinutes * 60_000);
  const backHref = href(`/restaurants/${restaurant.slug}?${new URLSearchParams({ date, partySize: String(partySize) })}`);

  function rejectNotes(message: MessageKey) {
    setNotesError(message);
    notesInput.current?.focus();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    setError(null);
    setNotesError(null);
    if (notes.length > MAX_NOTES) {
      setError({ message: "validation.form", code: "VALIDATION_FAILED" });
      rejectNotes("booking.notesTooLong");
      return;
    }

    // The same submission keeps its key, so a retry after a lost response cannot book twice (SPEC-004 §2.7).
    const fingerprint = JSON.stringify([restaurant.slug, startsAt, partySize, notes.trim()]);
    if (submission.current?.fingerprint !== fingerprint) {
      submission.current = { fingerprint, key: newIdempotencyKey() };
    }
    inFlight.current = true;
    setBusy(true);
    try {
      const reservation = await createReservation(
        restaurant.slug,
        { startsAt, partySize, ...(notes.trim() ? { notes: notes.trim() } : {}) },
        submission.current.key,
      );
      // A later booking of the same time is a new one, not a replay of this (possibly cancelled) reservation.
      submission.current = null;
      setNotes("");
      router.push(href(`/account/reservations/${reservation.id}?created=1`));
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "UNKNOWN";
      if (code === "IDEMPOTENCY_KEY_REUSED") submission.current = null;
      setError({ message: errorMessageKey(err), code });
      const field = fieldErrorKeys(err).notes;
      if (field) rejectNotes(field);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const slotGone = error?.code === "SLOT_UNAVAILABLE" || error?.code === "SLOT_NOT_OFFERED";
  const hasOtherBooking = error?.code === "OVERLAPPING_RESERVATION" || error?.code === "RESERVATION_LIMIT_REACHED";

  return (
    <div className="space-y-6">
      <dl className={`${cardClass} grid gap-4 sm:grid-cols-2`}>
        <div>
          <dt className="text-sm text-stone-600">{t("booking.restaurantLabel")}</dt>
          <dd className="font-medium">{restaurant.name}</dd>
        </div>
        <div>
          <dt className="text-sm text-stone-600">{t("booking.when")}</dt>
          <dd className="font-medium">
            {formatDate(date, locale)}, {formatTime(startsAt, zone)} ({zoneLabel(zone, new Date(startsAt))})
          </dd>
        </div>
        <div>
          <dt className="text-sm text-stone-600">{t("booking.party")}</dt>
          <dd className="font-medium">{t("booking.people", { count: partySize })}</dd>
        </div>
        <div>
          <dt className="text-sm text-stone-600">{t("booking.duration")}</dt>
          <dd className="font-medium">{t("booking.minutes", { count: restaurant.booking.durationMinutes })}</dd>
        </div>
      </dl>
      <p className="text-sm text-stone-700">
        {/* A time inside the cancellation window is still bookable, but never cancellable online. */}
        {deadline.getTime() > openedAt
          ? t("booking.policy", { deadline: formatDateTime(deadline.toISOString(), zone, locale) })
          : t("booking.policyClosed")}
      </p>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <p>{t(error.message)}</p>
            {slotGone && (
              <Link href={backHref} className={textLinkClass}>
                {t("booking.back")}
              </Link>
            )}
            {hasOtherBooking && (
              <Link href={href("/account/reservations")} className={textLinkClass}>
                {t("booking.viewReservations")}
              </Link>
            )}
          </div>
        )}
        <div>
          <label htmlFor={notesId} className="block text-sm font-medium text-stone-800">
            {t("booking.notes")} <span className="font-normal text-stone-600">{t("common.optional")}</span>
          </label>
          <textarea
            id={notesId}
            ref={notesInput}
            rows={3}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setNotesError(null);
            }}
            aria-invalid={notesError ? true : undefined}
            aria-describedby={`${notesId}-${notesError ? "error" : "hint"}`}
            className={controlClass}
          />
          {notesError ? (
            <p id={`${notesId}-error`} className="mt-1.5 text-sm text-red-700">
              {t(notesError)}
            </p>
          ) : (
            <p id={`${notesId}-hint`} className="mt-1.5 text-sm text-stone-600">
              {t("booking.notesHint")} {t("booking.notesCount", { count: notes.length })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" busy={busy}>
            {busy ? t("booking.confirming") : t("booking.confirm")}
          </Button>
          <Link href={backHref} className={textLinkClass}>
            {t("booking.back")}
          </Link>
        </div>
      </form>
    </div>
  );
}

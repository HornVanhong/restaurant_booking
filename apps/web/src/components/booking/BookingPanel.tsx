"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { controlClass, primaryLinkClass } from "@/components/ui/styles";
import { getAvailability } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Availability, BookingInfo } from "@/lib/api/types";
import { addDays, formatDate, formatTime, todayIn, zoneLabel } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

interface Props {
  slug: string;
  timeZone: string;
  booking: BookingInfo;
  initialDate?: string;
  initialParty?: number;
}

type Result =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: MessageKey }
  | { kind: "loaded"; availability: Availability };

const IDLE: Result = { kind: "idle" };
const subscribeNever = () => () => {};
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

export function BookingPanel({ slug, timeZone, booking, initialDate, initialParty }: Props) {
  const { locale, t, href } = useI18n();
  const { status, user } = useAuth();
  // "Today" is the restaurant's date and is only known in the browser; the server renders no date controls.
  const today = useSyncExternalStore(
    subscribeNever,
    () => todayIn(timeZone),
    () => null,
  );
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const [party, setParty] = useState(() =>
    Math.min(Math.max(initialParty ?? 2, booking.partySizeMin), booking.partySizeMax),
  );
  const [result, setResult] = useState<Result>(IDLE);
  const [selected, setSelected] = useState<string | null>(null);
  const [dateInvalid, setDateInvalid] = useState(false);
  // Unique even while an earlier restaurant page is kept hidden.
  const dateId = useId();
  const latest = useRef(0);
  const dateInput = useRef<HTMLInputElement>(null);

  // A page kept hidden for back navigation must not show old times when it comes back.
  useEffect(
    () => () => {
      latest.current += 1;
      setResult(IDLE);
      setSelected(null);
    },
    [],
  );

  if (!booking.bookable) return <p className="text-stone-600">{t("booking.notBookable")}</p>;
  if (today === null) {
    // Nothing else here: without JavaScript a loading message would never go away.
    return (
      <noscript>
        <p className="text-stone-600">{t("booking.needsJavaScript")}</p>
      </noscript>
    );
  }

  const max = addDays(today, booking.horizonDays);
  const inRange = (value: string) => isDate(value) && value >= today && value <= max;
  const date = typedDate ?? (initialDate && inRange(initialDate) ? initialDate : today);
  const sizes = Array.from(
    { length: booking.partySizeMax - booking.partySizeMin + 1 },
    (_, i) => booking.partySizeMin + i,
  );

  function change() {
    latest.current += 1;
    setResult(IDLE);
    setSelected(null);
  }

  async function findTimes(e: React.FormEvent) {
    e.preventDefault();
    change();
    setDateInvalid(!inRange(date));
    if (!inRange(date)) {
      dateInput.current?.focus();
      return;
    }
    const request = latest.current;
    setResult({ kind: "loading" });
    try {
      const availability = await getAvailability(slug, date, party);
      if (request === latest.current) setResult({ kind: "loaded", availability });
    } catch (err) {
      if (request === latest.current) setResult({ kind: "error", message: errorMessageKey(err) });
    }
  }

  const slots = result.kind === "loaded" ? result.availability.slots : [];
  const reviewPath = () =>
    href(`/restaurants/${slug}/book?${new URLSearchParams({ date, partySize: String(party), startsAt: selected! })}`);
  const canBook = status === "anonymous" || (status === "authenticated" && user?.role === "CUSTOMER");

  return (
    <div>
      <form onSubmit={findTimes} noValidate className="grid gap-4 @xl:grid-cols-[1fr_1fr_auto] @xl:items-start">
        <div>
          <label htmlFor={dateId} className="block text-sm font-medium text-stone-800">
            {t("booking.date")}
          </label>
          <input
            id={dateId}
            ref={dateInput}
            type="date"
            min={today}
            max={max}
            value={date}
            aria-invalid={dateInvalid || undefined}
            aria-describedby={`${dateId}-${dateInvalid ? "error" : "words"}`}
            onChange={(e) => {
              setTypedDate(e.target.value);
              setDateInvalid(false);
              change();
            }}
            className={controlClass}
          />
          {dateInvalid ? (
            <p id={`${dateId}-error`} role="alert" className="mt-1.5 text-sm text-red-700">
              {t("booking.dateRange", { min: formatDate(today, locale), max: formatDate(max, locale) })}
            </p>
          ) : (
            <p id={`${dateId}-words`} className="mt-1.5 text-sm text-stone-600">
              {isDate(date) ? formatDate(date, locale) : ""}
            </p>
          )}
        </div>
        <label className="block text-sm font-medium text-stone-800">
          {t("booking.partySize")}
          <select
            value={party}
            onChange={(e) => {
              setParty(Number(e.target.value));
              change();
            }}
            className={controlClass}
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {t("booking.people", { count: n })}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" busy={result.kind === "loading"} className="min-h-11 @xl:mt-7">
          {t("booking.findTimes")}
        </Button>
      </form>

      <p role="status" aria-live="polite" className="mt-4 text-sm text-stone-700">
        {result.kind === "loading" && t("booking.searching")}
        {result.kind === "loaded" &&
          (slots.length
            ? t("booking.timesFound", { count: slots.length })
            : t("booking.noTimes", { people: t("booking.people", { count: party }), date: formatDate(date, locale) }))}
      </p>
      {result.kind === "error" && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {t(result.message)}
        </p>
      )}

      {slots.length > 0 && (
        <>
          <fieldset className="mt-3">
            <legend className="font-medium">{t("booking.times", { date: formatDate(date, locale) })}</legend>
            <p className="text-sm text-stone-600">
              {t("booking.zoneNote", { zone: zoneLabel(timeZone, new Date(slots[0].startsAt)) })}
            </p>
            <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2">
              {slots.map((slot) => (
                <label
                  key={slot.startsAt}
                  className="motion-pick flex cursor-pointer items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2 tabular-nums transition duration-200 hover:-translate-y-0.5 hover:border-orange-700 hover:bg-orange-50 hover:shadow-card has-[:checked]:border-orange-700 has-[:checked]:bg-orange-100 has-[:checked]:font-semibold has-[:checked]:shadow-card"
                >
                  <input
                    type="radio"
                    name="startsAt"
                    value={slot.startsAt}
                    checked={selected === slot.startsAt}
                    onChange={() => setSelected(slot.startsAt)}
                    className="size-4 accent-orange-700"
                  />
                  {formatTime(slot.startsAt, timeZone)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-4">
            {status === "authenticated" && !canBook ? (
              <p className="text-stone-700">{t("booking.needsCustomer")}</p>
            ) : selected && canBook ? (
              <Link
                href={
                  status === "anonymous"
                    ? `${href("/login")}?next=${encodeURIComponent(reviewPath())}`
                    : reviewPath()
                }
                className={primaryLinkClass}
              >
                {t("booking.continue")}
              </Link>
            ) : (
              <p className="text-sm text-stone-600">{t("booking.chooseTime")}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

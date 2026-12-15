"use client";

import { BookingSteps } from "@/components/booking/BookingSteps";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { RequireRole } from "@/components/auth/RequireRole";
import { textLinkClass } from "@/components/ui/styles";
import { getAvailability, getRestaurant } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import type { RestaurantDetail } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { ReviewForm } from "./ReviewForm";

export function ReviewView() {
  return (
    <RequireRole roles={["CUSTOMER"]}>
      <ReviewContent />
    </RequireRole>
  );
}

type Loaded =
  { kind: "ready"; restaurant: RestaurantDetail } | { kind: "unavailable" } | { kind: "error"; message: MessageKey };

function ReviewContent() {
  const { t, href } = useI18n();
  const { slug } = useParams<{ slug: string }>();
  const search = useSearchParams();
  const date = search.get("date") ?? "";
  const partySize = Number(search.get("partySize"));
  const startsAt = search.get("startsAt") ?? "";
  const complete =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isInteger(partySize) &&
    partySize > 0 &&
    !Number.isNaN(Date.parse(startsAt));
  const [attempt, setAttempt] = useState(0);
  // A booking step: keyboard and screen-reader users start at its heading (SPEC-004 §2.9).
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const request = `${slug}|${date}|${partySize}|${startsAt}|${attempt}`;
  const [loaded, setLoaded] = useState<{
    request: string;
    result: Loaded;
  } | null>(null);

  useEffect(() => {
    if (!complete) return;
    let stale = false;
    const done = (result: Loaded) => {
      if (!stale) setLoaded({ request, result });
    };
    Promise.all([getRestaurant(slug), getAvailability(slug, date, partySize)])
      .then(([restaurant, availability]) => {
        const offered = availability.slots.some((s) => Date.parse(s.startsAt) === Date.parse(startsAt));
        done(offered ? { kind: "ready", restaurant } : { kind: "unavailable" });
      })
      .catch((err: unknown) => {
        // A date or party size the restaurant no longer accepts is the same as a taken time.
        if (err instanceof ApiError && err.status === 400) done({ kind: "unavailable" });
        else done({ kind: "error", message: errorMessageKey(err) });
      });
    return () => {
      stale = true;
    };
  }, [complete, request, slug, date, partySize, startsAt]);

  const result = loaded?.request === request ? loaded.result : null;
  const back = href(`/restaurants/${slug}?${new URLSearchParams({ date, partySize: String(partySize) })}`);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <BookingSteps current={2} />
      <h1 ref={heading} tabIndex={-1} className="mt-6 font-display text-3xl">
        {t("booking.reviewTitle")}
      </h1>
      <div className="mt-6">
        {!complete || result?.kind === "unavailable" ? (
          <div role="alert" className="space-y-2">
            <p>{t(complete ? "errors.SLOT_UNAVAILABLE" : "booking.invalidSelection")}</p>
            <Link href={back} className={textLinkClass}>
              {t("booking.back")}
            </Link>
          </div>
        ) : !result ? (
          <p aria-busy="true">{t("common.loading")}</p>
        ) : result.kind === "error" ? (
          <div role="alert" className="space-y-2">
            <p>{t(result.message)}</p>
            <button type="button" className={textLinkClass} onClick={() => setAttempt((a) => a + 1)}>
              {t("common.tryAgain")}
            </button>
          </div>
        ) : (
          <ReviewForm restaurant={result.restaurant} date={date} partySize={partySize} startsAt={startsAt} />
        )}
      </div>
    </div>
  );
}

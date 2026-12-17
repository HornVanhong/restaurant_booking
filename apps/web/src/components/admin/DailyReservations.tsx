"use client";

import { useId } from "react";

import { CalendarIcon } from "@/components/icons";
import { useResource } from "@/components/owner/useResource";
import { getStatistics } from "@/lib/api/admin";
import { addDays, formatDate, todayIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { AdminLoaded, EmptyState, panelClass, SkeletonBlock } from "./ui";

const ZONE = "Asia/Phnom_Penh";
/** A week back and a week ahead of today. */
const BEFORE = 6;
const AFTER = 7;

interface Day {
  date: string;
  count: number;
}

/** Clean axis steps: 1, 2 or 5 times a power of ten, at most four steps up to the highest day. */
export function axis(max: number): number[] {
  if (max <= 0) return [0];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough && Number.isInteger(s)) ?? Math.ceil(rough);
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
}

/**
 * Reservations taking place on each of 14 days, one `/statistics` answer per day: the API has no series, so each day is
 * asked for on its own and nothing is estimated (CHORE-048).
 */
export function DailyReservations({ refresh, className = "" }: { refresh: number; className?: string }) {
  const { t, locale } = useI18n();
  const id = useId();
  const today = todayIn(ZONE);
  const dates = Array.from({ length: BEFORE + AFTER + 1 }, (_, i) => addDays(today, i - BEFORE));
  const days = useResource(async (): Promise<Day[]> => {
    const answers = await Promise.all(dates.map((date) => getStatistics(date, date)));
    return answers.map((s, i) => ({
      date: dates[i],
      count: s.reservations.total,
    }));
  }, `${today}/${refresh}`);
  return (
    <figure aria-labelledby={id} className={`${panelClass} flex flex-col p-5 sm:p-6 ${className}`}>
      <figcaption className="flex flex-wrap items-start justify-between gap-2">
        <span>
          <span id={id} className="block text-lg font-semibold text-ink">
            {t("admin.overview.chartTitle")}
          </span>
          <span className="block text-sm text-ink-soft">
            {t("admin.overview.chartSubtitle", {
              from: formatDate(dates[0], locale),
              to: formatDate(dates[dates.length - 1], locale),
            })}
          </span>
        </span>
      </figcaption>
      <div className="mt-6 flex-1">
        <AdminLoaded resource={days} skeleton={<SkeletonBlock className="h-56" />}>
          {(data) =>
            data.every((d) => d.count === 0) ? (
              <EmptyState title={t("admin.overview.chartEmpty")} icon={<CalendarIcon className="size-6" />} />
            ) : (
              <Chart days={data} today={today} />
            )
          }
        </AdminLoaded>
      </div>
    </figure>
  );
}

function Chart({ days, today }: { days: Day[]; today: string }) {
  const { t, locale } = useI18n();
  const max = Math.max(...days.map((d) => d.count));
  const ticks = axis(max);
  const top = ticks[ticks.length - 1] || 1;
  const peak = days.findIndex((d) => d.count === max);
  const dayLabel = (date: string) => formatDate(date, locale);
  return (
    <>
      {/* The bars repeat the table below; screen readers get the table. */}
      <div aria-hidden="true" className="flex gap-2 pt-3">
        <div className="relative w-6 shrink-0 text-right text-xs text-ink-soft tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(tick / top) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div className="relative h-60 flex-1">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute inset-x-0 border-t border-line"
              style={{ bottom: `${(tick / top) * 100}%` }}
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {days.map((day, i) => {
              const isToday = day.date === today;
              const labelled = isToday || i === peak;
              return (
                <div key={day.date} className="group relative flex h-full flex-1 items-end justify-center">
                  <span className="absolute inset-x-0 bottom-0 mx-auto h-full w-full max-w-6 rounded-t-[8px] bg-cream/70" />
                  <span
                    className={`relative w-full max-w-6 rounded-t-[8px] transition-[filter,transform] duration-200 group-hover:brightness-105 motion-safe:animate-[grow_0.6s_var(--ease-soft)_both] ${isToday ? "bg-[repeating-linear-gradient(135deg,#c65d35_0_6px,#b8512c_6px_8px)] shadow-[0_8px_18px_-8px_rgb(169_68_36/0.8)]" : "bg-coral-mid group-hover:bg-brand"}`}
                    style={{
                      height: day.count ? `max(2px, ${(day.count / top) * 100}%)` : "0",
                      transformOrigin: "bottom",
                    }}
                  >
                    {labelled && day.count > 0 && (
                      <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold text-ink tabular-nums">
                        {day.count}
                      </span>
                    )}
                  </span>
                  <span className="pointer-events-none absolute bottom-1/2 left-1/2 z-10 hidden -translate-x-1/2 rounded-xl border border-line bg-white px-3 py-2 text-xs whitespace-nowrap shadow-lift group-hover:block motion-safe:animate-[tile-in_0.15s_ease-out_both]">
                    <strong className="block text-sm text-ink tabular-nums">{day.count}</strong>
                    <span className="text-ink-soft">{dayLabel(day.date)}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="mt-1.5 flex gap-[2px] pl-8 text-center text-[11px] text-ink-soft tabular-nums">
        {days.map((day) => (
          <span key={day.date} className={`flex-1 ${day.date === today ? "font-bold text-ink" : ""}`}>
            {Number(day.date.slice(8))}
          </span>
        ))}
      </div>
      <p aria-hidden="true" className="mt-2 flex items-center gap-2 text-xs text-ink-soft">
        <span className="inline-block size-2.5 rounded-full bg-brand" />
        {t("admin.overview.chartToday")}
      </p>
      <details className="mt-3 text-sm">
        <summary className="inline-flex cursor-pointer rounded-full border border-line px-3 py-1 font-medium text-brand-deep transition-colors hover:bg-peach">{t("admin.overview.chartTable")}</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{t("admin.overview.chartTitle")}</caption>
          <thead>
            <tr className="text-xs text-ink-soft">
              <th scope="col" className="py-1 font-medium">
                {t("admin.overview.chartDate")}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {t("admin.overview.reservations")}
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date} className="border-t border-line">
                <th scope="row" className="py-1 font-normal">
                  {dayLabel(day.date)}
                  {day.date === today && ` (${t("admin.overview.chartToday")})`}
                </th>
                <td className="py-1 text-right tabular-nums">{day.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

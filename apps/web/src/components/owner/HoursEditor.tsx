"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import { deleteException, getWeeklyHours, listExceptions, putException, putWeeklyHours } from "@/lib/api/owner";
import type { HoursException, Interval } from "@/lib/api/types";
import { addDays, formatDate, todayIn, weekdayName } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { ConfirmDialog } from "./ConfirmDialog";
import {
  dayProblems,
  isOvernight,
  MAX_RANGES_PER_DAY,
  type Range,
  toIntervals,
  toWeek,
  type Week,
  weekProblems,
} from "./hoursModel";
import { Loaded } from "./Loaded";
import { Notice, useNotice } from "./Notice";
import { dangerButtonClass, Named, smallButtonClass } from "./ui";
import { useDraft } from "./useDraft";
import { useResource } from "./useResource";

const PROBLEM: Record<string, MessageKey> = {
  missing: "owner.hours.missing",
  equal: "owner.hours.equal",
  overlap: "owner.hours.overlap",
};
const NEW_RANGE: Range = { opens: "11:00", closes: "22:00" };

interface RangesProps {
  /** Names the day in the controls, for screen readers. */
  name: string;
  ranges: Range[];
  errors: (string | undefined)[];
  onChange: (ranges: Range[]) => void;
}

function Ranges({ name, ranges, errors, onChange }: RangesProps) {
  const { t } = useI18n();
  const id = useId();
  const update = (i: number, change: Partial<Range>) =>
    onChange(ranges.map((r, n) => (n === i ? { ...r, ...change } : r)));
  return (
    <div className="space-y-2">
      {ranges.map((range, i) => {
        const errorId = errors[i] ? `${id}-${i}` : undefined;
        return (
          <div key={i}>
            <div className="flex flex-wrap items-end gap-2">
              {(["opens", "closes"] as const).map((end) => (
                <label key={end} className="text-sm font-medium text-stone-800">
                  {t(`owner.hours.${end}`)}
                  <span className="sr-only">
                    : {name} {i + 1}
                  </span>
                  <input
                    type="time"
                    value={range[end]}
                    onChange={(e) => update(i, { [end]: e.target.value })}
                    aria-invalid={errorId ? true : undefined}
                    aria-describedby={errorId}
                    className="mt-1 block rounded-lg border border-stone-300 bg-white px-3 py-2 aria-[invalid=true]:border-red-600"
                  />
                </label>
              ))}
              <button type="button" onClick={() => onChange(ranges.filter((_, n) => n !== i))} className={smallButtonClass}>
                <Named label={t("owner.actions.remove")} name={`${name} ${i + 1}`} />
              </button>
              {isOvernight(range) && <span className="pb-2 text-sm text-stone-600">{t("owner.hours.nextDay")}</span>}
            </div>
            {errorId && (
              <p id={errorId} className="mt-1 text-sm text-red-700">
                {t(errors[i] as MessageKey)}
              </p>
            )}
          </div>
        );
      })}
      {ranges.length < MAX_RANGES_PER_DAY && (
        <button type="button" onClick={() => onChange([...ranges, NEW_RANGE])} className={smallButtonClass}>
          <Named label={t("owner.hours.add")} name={name} />
        </button>
      )}
    </div>
  );
}

export function HoursEditor({ restaurantId, timeZone }: { restaurantId: string; timeZone: string }) {
  const weekly = useResource(() => getWeeklyHours(restaurantId), restaurantId);
  const exceptions = useResource(() => listExceptions(restaurantId), restaurantId);
  return (
    <>
      <Loaded resource={weekly}>
        {(data) => <WeeklyForm restaurantId={restaurantId} saved={data} onSaved={weekly.setData} />}
      </Loaded>
      <Loaded resource={exceptions}>
        {(data) => (
          <Exceptions restaurantId={restaurantId} timeZone={timeZone} exceptions={data} reload={exceptions.reload} />
        )}
      </Loaded>
    </>
  );
}

const weekDraft = (saved: { weekly: Interval[] }): { week: Week } => ({ week: toWeek(saved.weekly) });

interface WeeklyProps {
  restaurantId: string;
  saved: { weekly: Interval[] };
  onSaved: (saved: { weekly: Interval[] }) => void;
}

function WeeklyForm({ restaurantId, saved, onSaved }: WeeklyProps) {
  const { t, locale } = useI18n();
  const { draft, set, reset } = useDraft(saved, weekDraft);
  const [errors, setErrors] = useState<Map<string, string>>(new Map());
  const [busy, setBusy] = useState(false);
  const { notice, succeed, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);

  function change(day: number, ranges: Range[]) {
    set({ week: draft.week.map((r, i) => (i === day ? ranges : r)) });
    setErrors(new Map());
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const found = weekProblems(draft.week);
    setErrors(new Map([...found].map(([key, problem]) => [key, PROBLEM[problem]])));
    if (found.size) return;
    setBusy(true);
    try {
      const stored = await putWeeklyHours(restaurantId, toIntervals(draft.week));
      reset(stored);
      onSaved(stored);
      succeed("owner.actions.saved");
    } catch (err) {
      const rows = serverErrors(err, "weekly");
      if (rows.length) {
        const keys = draft.week.flatMap((ranges, day) => ranges.map((_, i) => `${day}-${i}`));
        setErrors(new Map(rows.map((n) => [keys[n], "owner.fieldError.hours"])));
      }
      fail(errorMessageKey(err), { focus: rows.length === 0 });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className={`${cardClass} space-y-4`}>
      <h2 className="font-semibold">{t("owner.hours.weekly")}</h2>
      <Notice notice={notice} />
      {draft.week.map((ranges, day) => {
        const name = weekdayName(day + 1, locale);
        return (
          <fieldset key={day} className="border-t border-stone-200 pt-3">
            <legend className="font-medium">{name}</legend>
            {ranges.length === 0 && <p className="mb-2 text-sm text-stone-600">{t("owner.hours.closed")}</p>}
            <Ranges
              name={name}
              ranges={ranges}
              errors={ranges.map((_, i) => errors.get(`${day}-${i}`))}
              onChange={(next) => change(day, next)}
            />
          </fieldset>
        );
      })}
      <Button type="submit" busy={busy}>
        {busy ? t("owner.actions.saving") : t("owner.hours.save")}
      </Button>
    </form>
  );
}

/** Indexes named by the server, for example `weekly[2]`. */
function serverErrors(err: unknown, field: string): number[] {
  if (!(err instanceof ApiError)) return [];
  return err.fieldErrors.flatMap((e) => {
    const match = /^(\w+)\[(\d+)\]/.exec(e.field);
    return match?.[1] === field ? [Number(match[2])] : [];
  });
}

interface ExceptionsProps {
  restaurantId: string;
  timeZone: string;
  exceptions: HoursException[];
  reload: () => void;
}

interface ExceptionDraft {
  date: string;
  closed: boolean;
  ranges: Range[];
  note: string;
}

const EMPTY_EXCEPTION: ExceptionDraft = { date: "", closed: true, ranges: [NEW_RANGE], note: "" };

function Exceptions({ restaurantId, timeZone, exceptions, reload }: ExceptionsProps) {
  const { t, locale } = useI18n();
  const [draft, setDraft] = useState<ExceptionDraft>(EMPTY_EXCEPTION);
  const [errors, setErrors] = useState<{ date?: MessageKey; note?: MessageKey; ranges?: (string | undefined)[] }>({});
  const [busy, setBusy] = useState(false);
  const { notice, succeed, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);
  const today = todayIn(timeZone);
  const last = addDays(today, 365);
  const set = (change: Partial<ExceptionDraft>) => {
    setDraft((d) => ({ ...d, ...change }));
    setErrors({});
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const ranges = draft.closed ? [] : draft.ranges;
    const problems = dayProblems(ranges).map((p) => p && PROBLEM[p]);
    const found = {
      date: !draft.date || draft.date < today || draft.date > last ? ("owner.hours.dateRange" as const) : undefined,
      note: draft.note.trim().length > 100 ? ("owner.fieldError.note" as const) : undefined,
      ranges: problems,
    };
    setErrors(found);
    if (found.date || found.note || problems.some(Boolean)) return;
    if (!draft.closed && ranges.length === 0) {
      fail("owner.hours.missing", { focus: true });
      return;
    }
    setBusy(true);
    try {
      await putException(restaurantId, draft.date, {
        closed: draft.closed,
        intervals: ranges,
        note: draft.note.trim() || null,
      });
      setDraft(EMPTY_EXCEPTION);
      succeed("owner.actions.saved", { focus: true });
      reload();
    } catch (err) {
      fail(errorMessageKey(err), { focus: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${cardClass} space-y-4`}>
      <h2 className="font-semibold">{t("owner.hours.exceptions")}</h2>
      <Notice notice={notice} />
      {exceptions.length === 0 ? (
        <p className="text-stone-600">{t("owner.hours.noExceptions")}</p>
      ) : (
        <ul className="divide-y divide-stone-200">
          {exceptions.map((x) => {
            const name = formatDate(x.date, locale);
            return (
              <li key={x.date} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="font-medium">{name}</p>
                  <p className="text-sm text-stone-600">
                    {x.closed ? t("owner.hours.closed") : x.intervals.map((i) => `${i.opens}–${i.closes}`).join(", ")}
                    {x.note ? ` · ${x.note}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={smallButtonClass}
                    onClick={() => {
                      set({
                        date: x.date,
                        closed: x.closed,
                        ranges: x.intervals.length ? x.intervals : [NEW_RANGE],
                        note: x.note ?? "",
                      });
                      form.current?.querySelector("input")?.focus();
                    }}
                  >
                    <Named label={t("owner.actions.edit")} name={name} />
                  </button>
                  <ConfirmDialog
                    trigger={<Named label={t("owner.actions.delete")} name={name} />}
                    triggerClassName={dangerButtonClass}
                    title={t("owner.hours.deleteTitle")}
                    body={name}
                    confirmLabel={t("owner.actions.delete")}
                    onConfirm={async () => {
                      await deleteException(restaurantId, x.date);
                      return () => {
                        succeed("owner.actions.deleted", { focus: true });
                        reload();
                      };
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <form ref={form} onSubmit={onSubmit} noValidate className="space-y-3 border-t border-stone-200 pt-4">
        <h3 className="font-medium">{t("owner.hours.newException")}</h3>
        <Field
          label={t("owner.hours.date")}
          type="date"
          min={today}
          max={last}
          value={draft.date}
          onChange={(e) => set({ date: e.target.value })}
          error={errors.date && t(errors.date)}
          className="max-w-60"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.closed}
            onChange={(e) => set({ closed: e.target.checked })}
            className="size-5 accent-orange-800"
          />
          {t("owner.hours.closedAllDay")}
        </label>
        {!draft.closed && (
          <Ranges
            name={t("owner.hours.date")}
            ranges={draft.ranges}
            errors={errors.ranges ?? []}
            onChange={(ranges) => set({ ranges })}
          />
        )}
        <Field
          label={t("owner.hours.note")}
          value={draft.note}
          onChange={(e) => set({ note: e.target.value })}
          error={errors.note && t(errors.note)}
        />
        <Button type="submit" busy={busy}>
          {busy ? t("owner.actions.saving") : t("owner.hours.saveException")}
        </Button>
      </form>
    </section>
  );
}

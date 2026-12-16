"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, SelectField, TextAreaField } from "@/components/ui/Field";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import { createOwnerReservation, type OwnerBookingInput } from "@/lib/api/owner";
import type { DiningTable, OwnerReservation } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/auth/validation";
import { instantAt, localTimeIn, todayIn, zoneLabel } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { Notice, useNotice } from "./Notice";

type Source = OwnerBookingInput["source"];

interface Draft {
  source: Source;
  guestName: string;
  guestPhone: string;
  date: string;
  time: string;
  partySize: string;
  tableId: string;
  notes: string;
}

/** Fields the API reports (SPEC-010 §3) and the message each one shows; `startsAt` is shown on the time field. */
const API_FIELDS: Record<string, { field: string; message: MessageKey }> = {
  source: { field: "source", message: "owner.booking.errors.source" },
  guestName: { field: "guestName", message: "owner.booking.errors.guestName" },
  guestPhone: { field: "guestPhone", message: "owner.booking.errors.guestPhone" },
  startsAt: { field: "time", message: "owner.booking.errors.startsAt" },
  partySize: { field: "partySize", message: "owner.booking.errors.partySize" },
  notes: { field: "notes", message: "owner.booking.errors.notes" },
  tableId: { field: "tableId", message: "owner.booking.errors.tableId" },
};

const PHONE = /^\+?[0-9]{8,19}$/;
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);
const newKey = () => crypto.randomUUID();

/** The tables a party of this size may be given: active, and within their seat range. */
export function fittingTables(tables: DiningTable[], partySize: number): DiningTable[] {
  return tables.filter(
    (t) => t.active && (!Number.isInteger(partySize) || (t.minCapacity <= partySize && partySize <= t.capacity)),
  );
}

/** Checks the draft in the browser; the API checks again (opening hours, booking rules, free tables). */
export function validateDraft(d: Draft): FieldErrors {
  const party = whole(d.partySize);
  const name = d.guestName.trim();
  const errors: Record<string, MessageKey | undefined> = {
    guestName: !name || name.length > 100 ? "owner.booking.errors.guestName" : undefined,
    guestPhone: d.guestPhone.trim() && !PHONE.test(d.guestPhone.trim()) ? "owner.booking.errors.guestPhone" : undefined,
    date: d.date ? undefined : "owner.booking.errors.date",
    time: /^\d{2}:\d{2}$/.test(d.time) ? undefined : "owner.booking.errors.time",
    partySize: party >= 1 && party <= 50 ? undefined : "owner.booking.errors.partySize",
    notes: d.notes.trim().length > 500 ? "owner.booking.errors.notes" : undefined,
  };
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v)) as FieldErrors;
}

/** The request body of SPEC-010 §3 for a valid draft. */
export function toInput(d: Draft, timeZone: string): OwnerBookingInput {
  return {
    source: d.source,
    guestName: d.guestName.trim(),
    ...(d.guestPhone.trim() && { guestPhone: d.guestPhone.trim() }),
    startsAt: instantAt(d.date, d.time, timeZone),
    partySize: whole(d.partySize),
    ...(d.notes.trim() && { notes: d.notes.trim() }),
    ...(d.tableId && { tableId: d.tableId }),
  };
}

interface Props {
  restaurantId: string;
  timeZone: string;
  tables: DiningTable[];
  onCreated: (reservation: OwnerReservation) => void;
  onClose: () => void;
  /** For tests: the current moment. */
  now?: () => Date;
}

/** Phone and walk-in bookings entered by the owner (FR-034, SPEC-010 §2.4). Plain and solid, like the other owner forms. */
export function OwnerBookingForm({ restaurantId, timeZone, tables, onCreated, onClose, now = () => new Date() }: Props) {
  const { t } = useI18n();
  const empty = (): Draft => ({
    source: "PHONE",
    guestName: "",
    guestPhone: "",
    date: todayIn(timeZone, now()),
    time: "",
    partySize: "2",
    tableId: "",
    notes: "",
  });
  const [draft, setDraft] = useState<Draft>(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { notice, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);
  // One key per draft: a repeated click on Save returns the first booking; any change makes a new booking.
  const key = useRef(newKey());
  const set = (change: Partial<Draft>) => {
    key.current = newKey();
    setDraft((d) => {
      const next = { ...d, ...change };
      const fits = fittingTables(tables, whole(next.partySize)).some((table) => table.id === next.tableId);
      return fits ? next : { ...next, tableId: "" };
    });
  };
  const error = (field: string) => (errors[field] ? t(errors[field]) : undefined);
  const party = whole(draft.partySize);

  function chooseSource(source: Source) {
    if (source === "WALK_IN") {
      const at = now();
      set({ source, date: todayIn(timeZone, at), time: localTimeIn(at, timeZone) });
    } else {
      set({ source });
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await createOwnerReservation(restaurantId, toInput(draft, timeZone), key.current);
      key.current = newKey();
      setDraft(empty());
      onCreated(created);
    } catch (err) {
      const fields: FieldErrors =
        err instanceof ApiError
          ? Object.fromEntries(
              err.fieldErrors.flatMap((f) => (API_FIELDS[f.field] ? [[API_FIELDS[f.field].field, API_FIELDS[f.field].message]] : [])),
            )
          : {};
      setErrors(fields);
      if (Object.keys(fields).length === 0) {
        fail(err instanceof ApiError && err.code === "SLOT_UNAVAILABLE" ? "owner.booking.taken" : errorMessageKey(err), {
          focus: true,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="space-y-4" aria-labelledby="owner-booking-title">
      <h2 id="owner-booking-title" className="font-semibold">
        {t("owner.booking.title")}
      </h2>
      <Notice notice={notice} />
      <fieldset>
        <legend className="text-sm font-medium text-stone-800">{t("owner.booking.type")}</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          {(["PHONE", "WALK_IN"] as const).map((source) => (
            <label
              key={source}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 has-[:checked]:border-orange-700 has-[:checked]:bg-orange-50"
            >
              <input
                type="radio"
                name="source"
                value={source}
                checked={draft.source === source}
                onChange={() => chooseSource(source)}
                className="size-4 accent-orange-700"
              />
              {t(source === "PHONE" ? "owner.booking.phone" : "owner.booking.walkIn")}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t("owner.booking.guestName")}
          value={draft.guestName}
          onChange={(e) => set({ guestName: e.target.value })}
          error={error("guestName")}
          autoComplete="off"
        />
        <Field
          label={`${t("owner.booking.guestPhone")} ${t("common.optional")}`}
          type="tel"
          inputMode="tel"
          value={draft.guestPhone}
          onChange={(e) => set({ guestPhone: e.target.value })}
          error={error("guestPhone")}
          autoComplete="off"
        />
        <Field
          label={t("owner.booking.date")}
          type="date"
          value={draft.date}
          onChange={(e) => set({ date: e.target.value })}
          error={error("date")}
        />
        <Field
          label={t("owner.booking.time")}
          type="time"
          value={draft.time}
          onChange={(e) => set({ time: e.target.value })}
          error={error("time")}
          hint={t("owner.booking.timeHint", { zone: zoneLabel(timeZone) })}
        />
        <Field
          label={t("owner.booking.partySize")}
          type="number"
          inputMode="numeric"
          min={1}
          max={50}
          value={draft.partySize}
          onChange={(e) => set({ partySize: e.target.value })}
          error={error("partySize")}
        />
        <SelectField
          label={t("owner.booking.table")}
          value={draft.tableId}
          onChange={(e) => set({ tableId: e.target.value })}
          error={error("tableId")}
        >
          <option value="">{t("owner.booking.autoTable")}</option>
          {fittingTables(tables, party).map((table) => (
            <option key={table.id} value={table.id}>
              {t("owner.booking.tableOption", { label: table.label, min: table.minCapacity, max: table.capacity })}
            </option>
          ))}
        </SelectField>
      </div>
      <TextAreaField
        label={`${t("owner.booking.notes")} ${t("common.optional")}`}
        value={draft.notes}
        onChange={(e) => set({ notes: e.target.value })}
        error={error("notes")}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={busy}>
          {t("owner.booking.save")}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("owner.booking.close")}
        </Button>
      </div>
    </form>
  );
}

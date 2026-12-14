"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey, ownerFieldErrors } from "@/lib/api/errorMessages";
import { getBookingSettings, putBookingSettings } from "@/lib/api/owner";
import type { BookingSettings } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey, Values } from "@/lib/i18n/translate";

import { Loaded } from "./Loaded";
import { Notice, useNotice } from "./Notice";
import { useDraft } from "./useDraft";
import { useResource } from "./useResource";

type Name = keyof BookingSettings;

/** The API's limits (SPEC-003 §3.3). `slotIntervalMinutes` is a choice. */
const LIMITS: Record<Name, { min: number; max: number; step?: number }> = {
  slotIntervalMinutes: { min: 15, max: 60 },
  durationMinutes: { min: 30, max: 360, step: 15 },
  bufferMinutes: { min: 0, max: 120, step: 5 },
  horizonDays: { min: 1, max: 365 },
  minLeadMinutes: { min: 0, max: 10080 },
  partySizeMin: { min: 1, max: 50 },
  partySizeMax: { min: 1, max: 50 },
  customerCancelCutoffMinutes: { min: 0, max: 10080 },
};
const NAMES = Object.keys(LIMITS) as Name[];
const SLOTS = ["15", "30", "60"];

type Draft = Record<Name, string>;
type Errors = Partial<Record<Name, { message: MessageKey; values?: Values }>>;

const toDraft = (s: BookingSettings) => Object.fromEntries(NAMES.map((n) => [n, String(s[n])])) as Draft;

function check(draft: Draft): Errors {
  const errors: Errors = {};
  for (const name of NAMES) {
    const { min, max, step } = LIMITS[name];
    const value = /^\d+$/.test(draft[name].trim()) ? Number(draft[name]) : NaN;
    if (!(value >= min && value <= max) || (step && (value - min) % step !== 0)) {
      errors[name] = { message: step ? "owner.rules.step" : "owner.rules.range", values: { min, max, step: step ?? 1 } };
    }
  }
  if (!errors.partySizeMin && !errors.partySizeMax && Number(draft.partySizeMax) < Number(draft.partySizeMin)) {
    errors.partySizeMax = { message: "owner.rules.partyOrder" };
  }
  return errors;
}

export function BookingRulesForm({ restaurantId }: { restaurantId: string }) {
  const settings = useResource(() => getBookingSettings(restaurantId), restaurantId);
  return (
    <Loaded resource={settings}>
      {(saved) => <Rules restaurantId={restaurantId} saved={saved} onSaved={settings.setData} />}
    </Loaded>
  );
}

interface Props {
  restaurantId: string;
  saved: BookingSettings;
  onSaved: (saved: BookingSettings) => void;
}

function Rules({ restaurantId, saved, onSaved }: Props) {
  const { t } = useI18n();
  const { draft, set, reset } = useDraft(saved, toDraft);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const { notice, succeed, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);
  const error = (name: Name) => errors[name] && t(errors[name].message, errors[name].values);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const found = check(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = Object.fromEntries(NAMES.map((n) => [n, Number(draft[n])])) as unknown as BookingSettings;
      const stored = await putBookingSettings(restaurantId, body);
      reset(stored);
      onSaved(stored);
      succeed("owner.actions.saved");
    } catch (err) {
      const fields = Object.keys(ownerFieldErrors(err)).filter((f): f is Name => f in LIMITS);
      setErrors(
        Object.fromEntries(fields.map((f) => [f, { message: "owner.rules.range" as const, values: LIMITS[f] }])),
      );
      fail(errorMessageKey(err), { focus: fields.length === 0 });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="space-y-4">
      <p className="text-stone-600">{t("owner.rules.intro")}</p>
      <p className="text-sm text-stone-600">{t("owner.rules.appliesNew")}</p>
      <Notice notice={notice} />
      <div className="grid gap-4 sm:grid-cols-2">
        {NAMES.map((name) =>
          name === "slotIntervalMinutes" ? (
            <SelectField
              key={name}
              label={t(`owner.rules.${name}`)}
              value={draft[name]}
              onChange={(e) => set({ [name]: e.target.value } as Partial<Draft>)}
              error={error(name)}
            >
              {SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </SelectField>
          ) : (
            <Field
              key={name}
              label={t(`owner.rules.${name}`)}
              type="number"
              inputMode="numeric"
              value={draft[name]}
              onChange={(e) => set({ [name]: e.target.value } as Partial<Draft>)}
              error={error(name)}
            />
          ),
        )}
      </div>
      <Button type="submit" busy={busy}>
        {busy ? t("owner.actions.saving") : t("owner.actions.save")}
      </Button>
    </form>
  );
}

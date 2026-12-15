"use client";

import { useId } from "react";

import { cuisineName, PROVINCE_CODES, provinceKey } from "@/components/discovery/options";
import { Field, SelectField, TextAreaField } from "@/components/ui/Field";
import type { Cuisine } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { MAX_CUISINES, type ProfileDraft, timeZones } from "./profileModel";

interface Props {
  draft: ProfileDraft;
  set: (change: Partial<ProfileDraft>) => void;
  errors: FieldErrors;
  cuisines: Cuisine[];
}

/** The profile inputs, shared by creating and editing a restaurant (FR-007). */
export function ProfileFields({ draft, set, errors, cuisines }: Props) {
  const { t, locale } = useI18n();
  const error = (field: string) => (errors[field] ? t(errors[field]) : undefined);
  const noteId = useId();
  const full = draft.cuisineIds.length >= MAX_CUISINES;
  const toggle = (id: string, on: boolean) =>
    set({ cuisineIds: (on ? [...draft.cuisineIds, id] : draft.cuisineIds.filter((c) => c !== id)).sort() });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        label={t("owner.profile.name")}
        value={draft.name}
        onChange={(e) => set({ name: e.target.value })}
        error={error("name")}
        required
        className="sm:col-span-2"
      />
      <TextAreaField
        label={t("owner.profile.description")}
        value={draft.description}
        onChange={(e) => set({ description: e.target.value })}
        error={error("description")}
        rows={4}
        className="sm:col-span-2"
      />
      <Field
        label={t("owner.profile.phone")}
        type="tel"
        autoComplete="tel"
        value={draft.phone}
        onChange={(e) => set({ phone: e.target.value })}
        error={error("phone")}
      />
      <Field
        label={t("owner.profile.website")}
        type="url"
        value={draft.website}
        onChange={(e) => set({ website: e.target.value })}
        error={error("website")}
      />
      <SelectField
        label={t("owner.profile.priceLevel")}
        value={draft.priceLevel}
        onChange={(e) => set({ priceLevel: e.target.value })}
        error={error("priceLevel")}
      >
        <option value="">{t("owner.profile.noPrice")}</option>
        {[1, 2, 3, 4].map((level) => (
          <option key={level} value={level}>
            {"$".repeat(level)}
          </option>
        ))}
      </SelectField>
      <SelectField
        label={t("owner.profile.timeZone")}
        value={draft.timeZone}
        onChange={(e) => set({ timeZone: e.target.value })}
        error={error("timeZone")}
      >
        {timeZones(draft.timeZone).map((zone) => (
          <option key={zone} value={zone}>
            {zone}
          </option>
        ))}
      </SelectField>
      <Field
        label={t("owner.profile.addressLine")}
        value={draft.line}
        onChange={(e) => set({ line: e.target.value })}
        error={error("address.line")}
        autoComplete="street-address"
        className="sm:col-span-2"
      />
      <Field
        label={t("owner.profile.locality")}
        value={draft.locality}
        onChange={(e) => set({ locality: e.target.value })}
        error={error("address.locality")}
      />
      <SelectField
        label={t("owner.profile.province")}
        value={draft.province}
        onChange={(e) => set({ province: e.target.value })}
        error={error("address.province")}
      >
        <option value="">{t("owner.profile.chooseProvince")}</option>
        {PROVINCE_CODES.map((code) => (
          <option key={code} value={code}>
            {t(provinceKey(code))}
          </option>
        ))}
      </SelectField>
      <Field
        label={t("owner.profile.latitude")}
        inputMode="decimal"
        value={draft.latitude}
        onChange={(e) => set({ latitude: e.target.value })}
        error={error("address.latitude")}
        hint={t("owner.profile.coordinatesHint")}
      />
      <Field
        label={t("owner.profile.longitude")}
        inputMode="decimal"
        value={draft.longitude}
        onChange={(e) => set({ longitude: e.target.value })}
        error={error("address.longitude")}
      />
      <fieldset className="sm:col-span-2" aria-describedby={noteId}>
        <legend className="text-sm font-medium text-stone-800">{t("owner.profile.cuisines")}</legend>
        <p id={noteId} className={`mt-1 text-sm ${errors.cuisineIds ? "text-red-700" : "text-stone-600"}`}>
          {error("cuisineIds") ?? t("owner.profile.cuisinesHint")}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {cuisines.map((c) => {
            const checked = draft.cuisineIds.includes(c.id);
            return (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && full}
                  aria-invalid={errors.cuisineIds ? true : undefined}
                  onChange={(e) => toggle(c.id, e.target.checked)}
                  className="size-5 accent-orange-700"
                />
                {cuisineName(c, locale)}
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useId, useState } from "react";

import { rememberLocale } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { controlClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import type { Locale, User } from "@/lib/auth/types";
import { compact, fromApiError, phoneError, type FieldErrors } from "@/lib/auth/validation";
import { localizePath } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";
import { replacePage } from "@/lib/navigation";

import { useAuth } from "./AuthProvider";

export function ProfileForm({ user }: { user: User }) {
  const { updateProfile } = useAuth();
  const { t, locale: pageLocale } = useI18n();
  const localeId = useId();
  const pathname = usePathname();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [locale, setLocale] = useState<Locale>(user.preferredLocale);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const formRef = useFocusFirstInvalid(errors);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = compact({
      displayName: displayName.trim() ? undefined : "validation.nameRequired",
      phone: phoneError(phone),
    });
    setErrors(found);
    setFormError(Object.keys(found).length ? "validation.form" : null);
    setSaved(false);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await updateProfile({ displayName: displayName.trim(), phone: phone.trim() || null, preferredLocale: locale });
      setSaved(true);
      if (locale !== pageLocale) {
        rememberLocale(locale);
        replacePage(localizePath(pathname, locale));
      }
    } catch (err) {
      const { fields, form } = fromApiError(err);
      setErrors(fields);
      setFormError(form);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError && t(formError)} />
      {saved && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {t("profile.saved")}
        </p>
      )}
      <Field
        label={t("profile.fullName")}
        autoComplete="name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        error={errors.displayName && t(errors.displayName)}
      />
      <Field
        label={t("profile.phone")}
        type="tel"
        autoComplete="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        error={errors.phone && t(errors.phone)}
      />
      <div>
        <label htmlFor={localeId} className="block text-sm font-medium text-stone-800">
          {t("profile.language")}
        </label>
        <select id={localeId} value={locale} onChange={(e) => setLocale(e.target.value as Locale)} className={controlClass}>
          <option value="en">{t("nav.switchTo.en")}</option>
          <option value="km" lang="km">
            {t("nav.switchTo.km")}
          </option>
        </select>
      </div>
      <Button type="submit" busy={busy}>
        {busy ? t("profile.saving") : t("profile.save")}
      </Button>
    </form>
  );
}

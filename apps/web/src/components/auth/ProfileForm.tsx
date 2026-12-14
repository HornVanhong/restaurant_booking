"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import type { Locale, User } from "@/lib/auth/types";
import { compact, fromApiError, phoneError, type FieldErrors } from "@/lib/auth/validation";

import { useAuth } from "./AuthProvider";

export function ProfileForm({ user }: { user: User }) {
  const { updateProfile } = useAuth();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [locale, setLocale] = useState<Locale>(user.preferredLocale);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = compact({
      displayName: displayName.trim() ? undefined : "Enter your name.",
      phone: phoneError(phone),
    });
    setErrors(found);
    setFormError(null);
    setSaved(false);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await updateProfile({ displayName: displayName.trim(), phone: phone.trim() || null, preferredLocale: locale });
      setSaved(true);
    } catch (err) {
      const { fields, form } = fromApiError(err);
      setErrors(fields);
      setFormError(form);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      {saved && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Profile saved.
        </p>
      )}
      <Field label="Full name" autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} error={errors.displayName} />
      <Field label="Phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
      <div>
        <label htmlFor="preferred-locale" className="block text-sm font-medium text-stone-800">
          Language
        </label>
        <select
          id="preferred-locale"
          value={locale}
          onChange={(e) => setLocale(e.target.value as Locale)}
          className="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 shadow-sm focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/20"
        >
          <option value="en">English</option>
          <option value="km" lang="km">
            ខ្មែរ (Khmer)
          </option>
        </select>
      </div>
      <Button type="submit" busy={busy}>
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { textLinkClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { safeNext } from "@/lib/auth/redirect";
import type { AccountType } from "@/lib/auth/types";
import { compact, emailError, fromApiError, passwordError, phoneError, type FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { useAuth } from "./AuthProvider";
import { useGoToLanding } from "./useLandingPath";

const ACCOUNT_TYPES: { value: AccountType; label: MessageKey; description: MessageKey }[] = [
  { value: "CUSTOMER", label: "auth.customerLabel", description: "auth.customerHint" },
  { value: "RESTAURANT_OWNER", label: "auth.ownerLabel", description: "auth.ownerHint" },
];

export function RegisterForm() {
  const { register, updateProfile } = useAuth();
  const { t, href, locale } = useI18n();
  const goToLanding = useGoToLanding();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const initialType: AccountType = searchParams.get("type") === "owner" ? "RESTAURANT_OWNER" : "CUSTOMER";
  const [accountType, setAccountType] = useState<AccountType>(initialType);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useFocusFirstInvalid(errors);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = compact({
      displayName: displayName.trim() ? undefined : "validation.nameRequired",
      email: emailError(email),
      password: passwordError(password),
      phone: phoneError(phone),
    });
    setErrors(found);
    setFormError(Object.keys(found).length ? "validation.form" : null);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const user = await register({
        accountType,
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });
      // A new account has no language of its own yet: it takes the one the person registered in.
      if (user.preferredLocale !== locale) {
        await updateProfile({ preferredLocale: locale }).catch(() => undefined);
      }
      goToLanding({ ...user, preferredLocale: locale }, next);
      setPassword("");
      setBusy(false);
    } catch (err) {
      const { fields, form } = fromApiError(err);
      setErrors(fields);
      setFormError(form);
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError && t(formError)} />
      <fieldset>
        <legend className="text-sm font-medium text-stone-800">{t("auth.accountType")}</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {ACCOUNT_TYPES.map((type) => (
            <label
              key={type.value}
              className="flex cursor-pointer gap-3 rounded-lg border border-stone-300 p-3 has-[:checked]:border-amber-700 has-[:checked]:bg-amber-50"
            >
              <input
                type="radio"
                name="accountType"
                value={type.value}
                checked={accountType === type.value}
                onChange={() => setAccountType(type.value)}
                className="mt-1 size-4 accent-orange-800"
              />
              <span>
                <span className="block text-sm font-semibold text-stone-900">{t(type.label)}</span>
                <span className="block text-sm text-stone-600">{t(type.description)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field
        label={t("auth.fullName")}
        autoComplete="name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        error={errors.displayName && t(errors.displayName)}
      />
      <Field
        label={t("auth.email")}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email && t(errors.email)}
      />
      <Field
        label={t("auth.password")}
        type="password"
        autoComplete="new-password"
        hint={t("auth.passwordHint")}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password && t(errors.password)}
      />
      <Field
        label={t("auth.phoneOptional")}
        type="tel"
        autoComplete="tel"
        hint={t("auth.phoneHint")}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        error={errors.phone && t(errors.phone)}
      />
      <Button type="submit" busy={busy} className="w-full">
        {busy ? t("auth.creating") : t("auth.create")}
      </Button>
      <p className="text-center text-sm text-stone-600">
        {t("auth.haveAccount")}{" "}
        <Link href={next ? `${href("/login")}?next=${encodeURIComponent(next)}` : href("/login")} className={textLinkClass}>
          {t("auth.signIn")}
        </Link>
      </p>
    </form>
  );
}

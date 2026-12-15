"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PasswordField } from "@/components/ui/PasswordField";
import { FormAlert } from "@/components/ui/FormAlert";
import { textLinkClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { safeNext } from "@/lib/auth/redirect";
import { compact, emailError, fromApiError, type FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { useAuth } from "./AuthProvider";
import { useGoToLanding } from "./useLandingPath";

export function LoginForm() {
  const { login } = useAuth();
  const { t, href } = useI18n();
  const goToLanding = useGoToLanding();
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useFocusFirstInvalid(errors);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = compact({
      email: emailError(email),
      password: password ? undefined : "validation.passwordRequired",
    });
    setErrors(found);
    setFormError(Object.keys(found).length ? "validation.form" : null);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const user = await login(email, password);
      goToLanding(user, next);
      // The page can be kept hidden for back navigation, so don't keep the password or the busy state.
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
      <Field
        label={t("auth.email")}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email && t(errors.email)}
      />
      <PasswordField
        label={t("auth.password")}
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password && t(errors.password)}
      />
      <Button type="submit" busy={busy} className="w-full py-3">
        {busy ? t("auth.signingIn") : t("nav.signIn")}
      </Button>
      <p className="border-t border-stone-100 pt-4 text-center text-sm text-stone-600">
        {t("auth.newHere")}{" "}
        <Link href={next ? `${href("/register")}?next=${encodeURIComponent(next)}` : href("/register")} className={textLinkClass}>
          {t("auth.createAccount")}
        </Link>
      </p>
    </form>
  );
}

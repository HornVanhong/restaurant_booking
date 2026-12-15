"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { FormAlert } from "@/components/ui/FormAlert";
import { Loading } from "@/components/ui/Loading";
import { alertClass, primaryLinkClass, successClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { resetPassword } from "@/lib/api/admin";
import { compact, fromApiError, passwordError, type FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

/** Sets a password with a one-time link (FR-029). The code is read once and removed from the address bar. */
export function ResetPasswordForm() {
  const { t, href } = useI18n();
  const read = useRef(false);
  /** `undefined`: not read yet. */
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const formRef = useFocusFirstInvalid(errors);

  useEffect(() => {
    function takeToken() {
      const found = new URLSearchParams(window.location.hash.slice(1)).get("token");
      if (window.location.hash) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
      setToken(found);
      setDone(false);
    }
    if (!read.current) {
      read.current = true;
      takeToken();
    }
    // Opening another link while on this page changes only the fragment.
    const onHash = () => window.location.hash && takeToken();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !token) return;
    const found = compact({
      password: passwordError(password),
      again: again === password ? undefined : "reset.mismatch",
    });
    setErrors(found);
    setFormError(Object.keys(found).length ? "validation.form" : null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await resetPassword(token, password);
      setPassword("");
      setAgain("");
      setDone(true);
    } catch (err) {
      const { fields, form } = fromApiError(err);
      setErrors(fields);
      setFormError(form);
    } finally {
      setBusy(false);
    }
  }

  if (token === undefined) return <Loading />;
  if (token === null) {
    return (
      <p role="alert" className={alertClass}>
        {t("reset.noCode")}
      </p>
    );
  }
  if (done) {
    return (
      <div className="space-y-4">
        <p role="status" className={successClass}>
          {t("reset.done")}
        </p>
        <Link href={href("/login")} className={`${primaryLinkClass} w-full py-3`}>
          {t("reset.signIn")}
        </Link>
      </div>
    );
  }
  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError && t(formError)} />
      <PasswordField
        label={t("reset.password")}
        autoComplete="new-password"
        hint={t("auth.passwordHint")}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password && t(errors.password)}
      />
      <PasswordField
        label={t("reset.again")}
        autoComplete="new-password"
        value={again}
        onChange={(e) => setAgain(e.target.value)}
        error={errors.again && t(errors.again)}
      />
      <Button type="submit" busy={busy} className="w-full py-3">
        {busy ? t("reset.submitting") : t("reset.submit")}
      </Button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { FormAlert } from "@/components/ui/FormAlert";
import { textLinkClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { createAdmin, type ResetLink, type UserSummary } from "@/lib/api/admin";
import { compact, emailError, fromApiError, type FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { ResetLinkPanel } from "./ResetLinkPanel";
import { AdminHeader } from "./ui";

export function NewAdmin() {
  const { t, href, locale } = useI18n();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<(ResetLink & { user: UserSummary }) | null>(null);
  const formRef = useFocusFirstInvalid(errors);
  // A kept page is hidden, not discarded: forget the link when leaving.
  useEffect(() => () => setCreated(null), []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const found = compact({
      displayName: name.trim() ? undefined : "validation.nameRequired",
      email: emailError(email),
    });
    setErrors(found);
    setFormError(Object.keys(found).length ? "validation.form" : null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      setCreated(await createAdmin(email.trim(), name.trim()));
      setEmail("");
      setName("");
    } catch (err) {
      const { fields, form } = fromApiError(err);
      setErrors(fields);
      setFormError(form);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="text-sm">
        <Link href={href("/admin/users")} className={textLinkClass}>
          {t("admin.users.back")}
        </Link>
      </p>
      <AdminHeader
        title={t("admin.users.newTitle")}
        crumbs={[{ label: t("admin.nav.users"), href: href("/admin/users") }]}
        description={t("admin.users.newHint")}
      />
      <form ref={formRef} onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
        <FormAlert message={formError && t(formError)} />
        <Field
          label={t("admin.users.newName")}
          maxLength={100}
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.displayName && t(errors.displayName)}
        />
        <Field
          label={t("admin.users.newEmail")}
          type="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email && t(errors.email)}
        />
        <Button type="submit" busy={busy}>
          {t("admin.users.newSubmit")}
        </Button>
      </form>
      {created && (
        <>
          <p role="status">{t("admin.users.created")}</p>
          <ResetLinkPanel link={created} name={created.user.displayName} language={locale} />
          <p>
            <Link href={href(`/admin/users/${created.user.id}`)} className={textLinkClass}>
              {t("admin.users.openAccount")}
            </Link>
          </p>
        </>
      )}
    </>
  );
}

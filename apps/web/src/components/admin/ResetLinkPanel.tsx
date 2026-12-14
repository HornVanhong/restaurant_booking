"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { controlClass } from "@/components/ui/styles";
import type { ResetLink } from "@/lib/api/admin";
import { formatDateTime } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * Shows a one-time password link. The token is in the fragment, which browsers never send to a server (SPEC-006 §2.4).
 */
export function ResetLinkPanel({ link, name, language }: { link: ResetLink; name: string; language: Locale }) {
  const { t, locale } = useI18n();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const url = `${window.location.origin}/${language}/reset-password#token=${link.resetToken}`;

  useEffect(() => heading.current?.focus(), [link]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      input.current?.select();
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-5">
      <h2 ref={heading} id={`${id}-title`} tabIndex={-1} className="text-lg font-semibold">
        {t("admin.users.linkReady", { name })}
      </h2>
      <p className="text-sm">
        {t("admin.users.linkHelp", { expires: formatDateTime(link.expiresAt, "Asia/Phnom_Penh", locale) })}
      </p>
      <div>
        <label htmlFor={id} className="block text-sm font-medium">
          {t("admin.users.link")}
        </label>
        <input ref={input} id={id} readOnly value={url} onFocus={(e) => e.target.select()} className={controlClass} />
      </div>
      <Button type="button" variant="secondary" onClick={copy}>
        {t("admin.users.copy")}
      </Button>
      <p role="status" className="text-sm">
        {copied === null ? "" : t(copied ? "admin.users.copied" : "admin.users.copyFailed")}
      </p>
    </section>
  );
}

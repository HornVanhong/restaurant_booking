"use client";

import type { AccountStatus } from "@/lib/api/admin";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** The status is in words; the icon and colour only support it. */
export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const { t } = useI18n();
  const active = status === "ACTIVE";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium ${
        active ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"
      }`}
    >
      <span aria-hidden="true">{active ? "✓" : "✕"}</span>
      {t(`admin.users.statusName.${status}`)}
    </span>
  );
}

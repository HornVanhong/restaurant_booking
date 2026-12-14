"use client";

import type { AccountStatus } from "@/lib/api/admin";
import { badgeClass } from "@/components/ui/styles";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** The status is in words; the icon and colour only support it. */
export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const { t } = useI18n();
  const [colour, icon] = {
    ACTIVE: ["bg-emerald-50 text-emerald-800", "✓"],
    SUSPENDED: ["bg-red-50 text-red-800", "✕"],
    DELETED: ["bg-stone-100 text-stone-700", "–"],
  }[status];
  return (
    <span className={`${badgeClass} ${colour}`}>
      <span aria-hidden="true">{icon}</span>
      {t(`admin.users.statusName.${status}`)}
    </span>
  );
}

"use client";

import type { RestaurantStatus } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

const STYLE: Record<RestaurantStatus, { icon: string; className: string }> = {
  DRAFT: { icon: "○", className: "bg-stone-100 text-stone-800" },
  PENDING_REVIEW: { icon: "…", className: "bg-amber-50 text-amber-900" },
  APPROVED: { icon: "✓", className: "bg-emerald-50 text-emerald-800" },
  REJECTED: { icon: "!", className: "bg-red-50 text-red-800" },
  SUSPENDED: { icon: "✕", className: "bg-red-50 text-red-800" },
};

/** The status is in words; the icon and colour only support it. */
export function RestaurantStatusBadge({ status }: { status: RestaurantStatus }) {
  const { t } = useI18n();
  const style = STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium ${style.className}`}>
      <span aria-hidden="true">{style.icon}</span>
      {t(`owner.status.${status}`)}
    </span>
  );
}

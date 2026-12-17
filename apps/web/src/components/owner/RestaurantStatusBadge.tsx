"use client";

import type { RestaurantStatus } from "@/lib/api/types";
import { badgeClass } from "@/components/ui/styles";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** Draft is amber, in review sky, published green, and both problems red (CHORE-054). */
export const STATUS_STYLE: Record<RestaurantStatus, { icon: string; badge: string; dot: string }> = {
  DRAFT: { icon: "○", badge: "bg-amber-50 text-amber-900", dot: "bg-amber-500" },
  PENDING_REVIEW: { icon: "…", badge: "bg-sky-50 text-sky-900", dot: "bg-sky-500" },
  APPROVED: { icon: "✓", badge: "bg-emerald-50 text-emerald-800", dot: "bg-emerald-500" },
  REJECTED: { icon: "!", badge: "bg-red-50 text-red-800", dot: "bg-red-500" },
  SUSPENDED: { icon: "✕", badge: "bg-red-50 text-red-800", dot: "bg-red-500" },
};

/** The status is in words; the icon and colour only support it. */
export function RestaurantStatusBadge({ status }: { status: RestaurantStatus }) {
  const { t } = useI18n();
  const style = STATUS_STYLE[status];
  return (
    <span className={`${badgeClass} ${style.badge} transition-colors duration-300`}>
      <span aria-hidden="true">{style.icon}</span>
      {t(`owner.status.${status}`)}
    </span>
  );
}

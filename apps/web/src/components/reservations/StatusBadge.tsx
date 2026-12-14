"use client";

import type { ReservationStatus } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

const STYLE: Record<ReservationStatus, { icon: string; className: string }> = {
  CONFIRMED: { icon: "✓", className: "bg-emerald-50 text-emerald-800" },
  CANCELLED: { icon: "✕", className: "bg-red-50 text-red-800" },
  COMPLETED: { icon: "●", className: "bg-stone-100 text-stone-800" },
  NO_SHOW: { icon: "!", className: "bg-amber-50 text-amber-900" },
};

/** Status is always in words; the icon and colour only support them (SPEC-004 §2.9). */
export function StatusBadge({ status }: { status: ReservationStatus }) {
  const { t } = useI18n();
  const style = STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium ${style.className}`}>
      <span aria-hidden="true">{style.icon}</span>
      {t(`reservations.statusName.${status}`)}
    </span>
  );
}

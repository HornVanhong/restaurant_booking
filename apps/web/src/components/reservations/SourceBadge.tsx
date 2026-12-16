"use client";

import { badgeClass } from "@/components/ui/styles";
import type { ReservationSource } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** A booking the restaurant entered, by phone or for a walk-in guest (FR-034). Online bookings show no badge. */
export function SourceBadge({ source }: { source: Exclude<ReservationSource, "ONLINE"> }) {
  const { t } = useI18n();
  return <span className={`${badgeClass} bg-sky-50 text-sky-900`}>{t(`reservations.sourceName.${source}`)}</span>;
}

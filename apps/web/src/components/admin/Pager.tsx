"use client";

import { smallButtonClass } from "@/components/owner/ui";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** Also shown on an emptied later page, so there is a way back. */
export function Pager({ page, totalPages, go }: { page: number; totalPages: number; go: (page: number) => void }) {
  const { t } = useI18n();
  if (totalPages <= 1 && page === 0) return null;
  return (
    <nav aria-label={t("common.pagination")} className="flex items-center justify-center gap-4">
      {page > 0 && (
        <button type="button" className={smallButtonClass} onClick={() => go(page - 1)}>
          {t("common.previous")}
        </button>
      )}
      <span aria-current="page">{t("common.pageOf", { page: page + 1, total: Math.max(totalPages, 1) })}</span>
      {page + 1 < totalPages && (
        <button type="button" className={smallButtonClass} onClick={() => go(page + 1)}>
          {t("common.next")}
        </button>
      )}
    </nav>
  );
}

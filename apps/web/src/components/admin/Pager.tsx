"use client";

import { ChevronIcon } from "@/components/icons";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { adminButtonClass } from "./ui";

/** Also shown on an emptied later page, so there is a way back. */
export function Pager({ page, totalPages, go }: { page: number; totalPages: number; go: (page: number) => void }) {
  const { t } = useI18n();
  if (totalPages <= 1 && page === 0) return null;
  return (
    <nav aria-label={t("common.pagination")} className="flex items-center justify-between gap-4 rounded-full border border-line bg-white/80 py-1.5 pr-1.5 pl-5 shadow-sm">
      <span aria-current="page" className="text-sm text-ink-soft">
        {t("common.pageOf", { page: page + 1, total: Math.max(totalPages, 1) })}
      </span>
      <span className="flex gap-2">
        {page > 0 && (
          <button type="button" className={adminButtonClass} onClick={() => go(page - 1)}>
            <ChevronIcon className="size-4 rotate-180" />
            {t("common.previous")}
          </button>
        )}
        {page + 1 < totalPages && (
          <button type="button" className={adminButtonClass} onClick={() => go(page + 1)}>
            {t("common.next")}
            <ChevronIcon className="size-4" />
          </button>
        )}
      </span>
    </nav>
  );
}

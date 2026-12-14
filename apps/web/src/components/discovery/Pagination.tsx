import Link from "next/link";

import type { Translate } from "@/lib/i18n/translate";

interface Props {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  t: Translate;
}

export function Pagination({ page, totalPages, hrefFor, t }: Props) {
  if (totalPages <= 1) return null;
  const link = "rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-50";
  return (
    <nav aria-label={t("common.pagination")} className="mt-8 flex flex-wrap items-center justify-center gap-3">
      {page > 0 && (
        <Link href={hrefFor(page - 1)} className={link}>
          {t("common.previous")}
        </Link>
      )}
      <span aria-current="page" className="text-sm text-stone-600">
        {t("common.pageOf", { page: page + 1, total: totalPages })}
      </span>
      {page + 1 < totalPages && (
        <Link href={hrefFor(page + 1)} className={link}>
          {t("common.next")}
        </Link>
      )}
    </nav>
  );
}

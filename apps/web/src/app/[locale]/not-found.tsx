import Link from "next/link";

import { textLinkClass } from "@/components/ui/styles";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t, href } = await getI18n();
  return (
    <div className="mx-auto max-w-lg px-6 py-20 text-center">
      <h1 className="font-display text-3xl tracking-tight">{t("notFound.title")}</h1>
      <p className="mt-6">
        <Link href={href("/")} className={textLinkClass}>
          {t("notFound.home")}
        </Link>
      </p>
    </div>
  );
}

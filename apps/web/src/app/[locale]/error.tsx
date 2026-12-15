"use client";

import { Button } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** Never shows the error itself: no stack traces, URLs or API details (SPEC-004 §5). */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="mx-auto max-w-lg px-6 py-20 text-center">
      <h1 className="font-display text-3xl tracking-tight">{t("error.title")}</h1>
      <p className="mt-3 text-stone-600">{t("error.body")}</p>
      <Button className="mt-6" onClick={() => retry()}>
        {t("common.tryAgain")}
      </Button>
    </div>
  );
}

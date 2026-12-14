"use client";

import { Loading } from "@/components/ui/Loading";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

interface Props<T> {
  resource: { data: T | null; error: MessageKey | null; loading: boolean };
  children: (data: T) => React.ReactNode;
}

/** Loading and error states around loaded data. What is already shown stays while it loads again. */
export function Loaded<T>({ resource, children }: Props<T>) {
  const { t } = useI18n();
  return (
    <>
      {resource.error && (
        <p role="alert" className="text-sm text-red-700">
          {t(resource.error)}
        </p>
      )}
      {resource.data !== null ? children(resource.data) : resource.loading && <Loading />}
    </>
  );
}

import { getI18n } from "@/lib/i18n/server";

/**
 * Sign-in, registration and password reset: the form on the right and, on wide screens, a dining photo on the left.
 * The photo is decoration, so it is a CSS background and not page content. `wide` gives the registration form room
 * for two columns.
 */
export async function AuthCard({
  title,
  subtitle,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const { t } = await getI18n();
  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-stretch">
      <div className="relative isolate hidden overflow-hidden rounded-3xl bg-stone-900 bg-[url(/images/dining.jpg)] bg-cover bg-center lg:block">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-t from-stone-950/85 via-stone-950/30 to-transparent"
        />
        <p className="absolute inset-x-0 bottom-0 p-8 text-2xl font-bold tracking-tight text-balance text-white">
          {t("auth.panelTitle")}
        </p>
      </div>
      <div className={`mx-auto flex w-full flex-col justify-center ${wide ? "max-w-xl" : "max-w-md"}`}>
        <h1 className="font-display text-3xl text-stone-900 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-base text-stone-600">{subtitle}</p>}
        <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-5 shadow-card sm:mt-8 sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}

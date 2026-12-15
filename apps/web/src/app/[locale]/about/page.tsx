import Link from "next/link";

import { primaryLinkClass, secondaryLinkClass } from "@/components/ui/styles";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

export function generateMetadata() {
  return pageMetadata("about.title", "/about");
}

export default async function AboutPage() {
  const { t, href } = await getI18n();
  const block = "rounded-3xl border border-stone-200 bg-white p-6 shadow-card sm:p-8";
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-stone-900 sm:text-5xl">{t("about.title")}</h1>
          <p className="mt-5 text-lg text-stone-700">{t("about.lead", { app: t("app.name") })}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={href("/restaurants")} className={`${primaryLinkClass} min-h-11`}>
              {t("reservations.findRestaurant")}
            </Link>
            <Link href={href("/register?type=owner")} className={`${secondaryLinkClass} min-h-11`}>
              {t("home.listYourRestaurant")}
            </Link>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/about.jpg" alt="" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-lift" />
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <section aria-labelledby="guests-heading" className={block}>
          <h2 id="guests-heading" className="text-xl font-bold text-stone-900">
            {t("about.guestsTitle")}
          </h2>
          <p className="mt-3 leading-relaxed text-stone-700">{t("about.guestsBody")}</p>
        </section>
        <section aria-labelledby="owners-heading" className={block}>
          <h2 id="owners-heading" className="text-xl font-bold text-stone-900">
            {t("about.ownersTitle")}
          </h2>
          <p className="mt-3 leading-relaxed text-stone-700">{t("about.ownersBody")}</p>
        </section>
      </div>
    </div>
  );
}

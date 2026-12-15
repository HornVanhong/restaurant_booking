import type { Metadata } from "next";
import { Noto_Sans_Khmer, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { PlateIcon } from "@/components/icons";
import { SiteHeader } from "@/components/SiteHeader";
import { getMessages } from "@/lib/i18n/catalog";
import { LOCALES } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { getI18n } from "@/lib/i18n/server";

import "../globals.css";

// Self-hosted by Next.js at build time, so the strict policy (font-src 'self', NFR-011) holds.
const sans = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
// Only Khmer pages use it, so English pages don't preload it.
const khmer = Noto_Sans_Khmer({ variable: "--font-noto-khmer", subsets: ["khmer", "latin"], preload: false });

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: t("app.fullName"), template: `%s · ${t("app.fullName")}` },
    description: t("app.description"),
  };
}

/** No `nav` landmark here, so the header stays the only navigation with these link names. */
async function SiteFooter() {
  const { t, href } = await getI18n();
  const link = "text-stone-300 transition-colors hover:text-white";
  return (
    <footer className="mt-16 bg-stone-900 text-stone-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-2.5 text-lg font-bold text-white">
            <span
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-xl bg-orange-500 text-white"
            >
              <PlateIcon className="size-6" />
            </span>
            {t("app.name")}
          </p>
          <p className="mt-3 max-w-sm text-sm">{t("footer.tagline")}</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{t("footer.explore")}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href={href("/restaurants")} className={link}>
                {t("reservations.findRestaurant")}
              </Link>
            </li>
            <li>
              <Link href={href("/about")} className={link}>
                {t("about.title")}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{t("footer.business")}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href={href("/register?type=owner")} className={link}>
                {t("home.listYourRestaurant")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <p className="border-t border-stone-800 px-4 py-5 text-center text-sm text-stone-400">{t("footer.payment")}</p>
    </footer>
  );
}

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const { locale, t } = await getI18n();
  return (
    <html lang={locale} className={`${sans.variable} ${khmer.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-stone-900">
        <I18nProvider locale={locale} messages={getMessages(locale)}>
          <AuthProvider>
            <a href="#main" className="skip-link">
              {t("nav.skip")}
            </a>
            <SiteHeader />
            <main id="main" tabIndex={-1} className="flex flex-1 flex-col">
              {children}
            </main>
            <SiteFooter />
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

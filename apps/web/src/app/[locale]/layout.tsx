import type { Metadata } from "next";
import { Noto_Sans_Khmer, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { LogoMark } from "@/components/icons";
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

// The About page headline (CHORE-030). Latin only, and fetched only by pages that show it.
const editorial = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], preload: false });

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
  // The link is a 32 px tap target; the animated underline stays on the words.
  const link = "group/link inline-block py-1.5 text-stone-300 hover:text-white";
  const words = "motion-underline pb-0.5";
  return (
    <footer data-site-footer className="mt-16 text-stone-300">
      {/* Decorative ripples, unlike the hero's single swell: three short waves, light orange to dark, into the footer. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="block h-14 w-full sm:h-20 lg:h-24"
      >
        <path
          d="M0 34C180 10 360 10 540 34S900 58 1080 34S1300 12 1440 26V120H0Z"
          className="fill-orange-300"
          opacity="0.5"
        />
        <path
          d="M0 50C120 74 240 74 360 50S600 26 720 50S960 74 1080 50S1320 26 1440 50V120H0Z"
          className="fill-orange-600"
        />
        <path
          d="M0 68C120 46 240 46 360 68S600 90 720 68S960 46 1080 68S1320 90 1440 68V120H0Z"
          className="fill-stone-900"
        />
      </svg>
      <div className="bg-stone-900">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-4 pb-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-white">
              <LogoMark className="size-10 text-orange-500" />
              {t("app.name")}
            </p>
            <p className="mt-3 max-w-sm text-sm">{t("footer.tagline")}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{t("footer.explore")}</p>
            <ul className="mt-2 space-y-0.5 text-sm">
              <li>
                <Link href={href("/restaurants")} className={link}>
                  <span className={words}>{t("reservations.findRestaurant")}</span>
                </Link>
              </li>
              <li>
                <Link href={href("/about")} className={link}>
                  <span className={words}>{t("about.title")}</span>
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{t("footer.business")}</p>
            <ul className="mt-2 space-y-0.5 text-sm">
              <li>
                <Link href={href("/register?type=owner")} className={link}>
                  <span className={words}>{t("home.listYourRestaurant")}</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="border-t border-stone-800 px-4 py-5 text-center text-sm text-stone-400">{t("footer.payment")}</p>
      </div>
    </footer>
  );
}

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const { locale, t } = await getI18n();
  return (
    <html lang={locale} className={`${sans.variable} ${khmer.variable} ${editorial.variable} h-full antialiased`}>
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

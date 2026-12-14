import type { Metadata } from "next";
import { Fraunces, Geist, Noto_Sans_Khmer } from "next/font/google";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { PlateIcon } from "@/components/icons";
import { SiteHeader } from "@/components/SiteHeader";
import { getMessages } from "@/lib/i18n/catalog";
import { LOCALES } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { getI18n } from "@/lib/i18n/server";

import "../globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });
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

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const { locale, t } = await getI18n();
  return (
    <html lang={locale} className={`${sans.variable} ${serif.variable} ${khmer.variable} h-full antialiased`}>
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
            <footer className="mt-10 border-t border-stone-200 bg-white px-6 py-8 text-center text-sm text-stone-600">
              <PlateIcon className="mx-auto mb-2 size-7 text-orange-800/60" />
              {t("footer.payment")}
            </footer>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

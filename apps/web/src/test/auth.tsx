import { vi } from "vitest";

import { AuthContext, type AuthContextValue } from "@/components/auth/AuthProvider";
import type { User } from "@/lib/auth/types";
import { getMessages } from "@/lib/i18n/catalog";
import type { Locale } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/I18nProvider";

export const testUser = (overrides: Partial<User> = {}): User => ({
  id: "u1",
  email: "dara@example.com",
  displayName: "Dara",
  phone: null,
  role: "CUSTOMER",
  preferredLocale: "en",
  createdAt: "2026-12-14T00:00:00Z",
  ...overrides,
});

export function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    status: "anonymous",
    user: null,
    signingOut: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    updateProfile: vi.fn(),
    ...overrides,
  };
}

interface Props {
  value: AuthContextValue;
  locale?: Locale;
  children: React.ReactNode;
}

export function WithAuth({ value, locale = "en", children }: Props) {
  return (
    <I18nProvider locale={locale} messages={getMessages(locale)}>
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    </I18nProvider>
  );
}

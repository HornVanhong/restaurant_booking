import { vi } from "vitest";

import { AuthContext, type AuthContextValue } from "@/components/auth/AuthProvider";
import type { User } from "@/lib/auth/types";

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

export function WithAuth({ value, children }: { value: AuthContextValue; children: React.ReactNode }) {
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

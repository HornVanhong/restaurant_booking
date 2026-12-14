export type Role = "CUSTOMER" | "RESTAURANT_OWNER" | "ADMIN";
export type AccountType = "CUSTOMER" | "RESTAURANT_OWNER";
import type { Locale } from "@/lib/i18n/config";

export type { Locale };

export interface User {
  id: string;
  email: string;
  displayName: string;
  phone: string | null;
  role: Role;
  preferredLocale: Locale;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: User;
}

export interface RegisterInput {
  accountType: AccountType;
  email: string;
  password: string;
  displayName: string;
  phone?: string;
}

export interface ProfileUpdate {
  displayName?: string;
  phone?: string | null;
  preferredLocale?: Locale;
}

/** Where each role lands after signing in (without the locale prefix). */
export const ROLE_HOME: Record<Role, string> = {
  CUSTOMER: "/account",
  RESTAURANT_OWNER: "/owner",
  ADMIN: "/admin",
};

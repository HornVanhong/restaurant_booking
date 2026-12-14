"use client";

import { usePathname } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { apiFetch } from "@/lib/api/client";
import { CSRF_HEADER, clearSession, onSessionChange, refreshSession, setSession } from "@/lib/auth/session";
import type { AuthResponse, ProfileUpdate, RegisterInput, User } from "@/lib/auth/types";

export type AuthStatus = "loading" | "authenticated" | "anonymous";

export interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  /** True from an explicit sign-out until the next route change; guards then skip the login redirect. */
  signingOut: boolean;
  login(email: string, password: string): Promise<User>;
  register(input: RegisterInput): Promise<User>;
  logout(): Promise<void>;
  updateProfile(update: ProfileUpdate): Promise<User>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const CHANNEL = "rb-auth";

/** Calls `onChange` when the path changes. Separate so only this leaf waits for the URL during prerendering. */
function RouteChange({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  useEffect(() => onChange(), [pathname, onChange]);
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [signingOut, setSigningOut] = useState(false);
  const endSignOut = useCallback(() => setSigningOut(false), []);

  useEffect(() => {
    const unsubscribe = onSessionChange((session) => {
      setUser(session?.user ?? null);
      setStatus(session ? "authenticated" : "anonymous");
    });
    // Restore the session from the refresh cookie on first load.
    void refreshSession();

    // Signing out in one tab signs out the others.
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL) : null;
    if (channel) {
      channel.onmessage = (event) => {
        if (event.data === "logout") clearSession();
      };
    }
    return () => {
      unsubscribe();
      channel?.close();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const session = await apiFetch<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      auth: false,
      json: { email, password },
    });
    setSession(session);
    return session.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const session = await apiFetch<AuthResponse>("/api/v1/auth/register", { method: "POST", auth: false, json: input });
    setSession(session);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch<void>("/api/v1/auth/logout", { method: "POST", auth: false, headers: CSRF_HEADER });
    } finally {
      setSigningOut(true);
      clearSession();
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel(CHANNEL);
        channel.postMessage("logout");
        channel.close();
      }
    }
  }, []);

  const updateProfile = useCallback(async (update: ProfileUpdate) => {
    const updated = await apiFetch<User>("/api/v1/me", { method: "PATCH", json: update });
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(
    () => ({ status, user, signingOut, login, register, logout, updateProfile }),
    [status, user, signingOut, login, register, logout, updateProfile],
  );
  return (
    <AuthContext.Provider value={value}>
      <Suspense>
        <RouteChange onChange={endSignOut} />
      </Suspense>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

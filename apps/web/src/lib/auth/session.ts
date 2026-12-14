import type { AuthResponse } from "./types";

/**
 * Browser session state (SPEC-001 §2.5, §2.11). The access token lives only in memory. The refresh token is an
 * HttpOnly cookie that JavaScript cannot read; refreshing rotates it, and presenting an old one revokes the session
 * (except in the first seconds, SPEC-001 §2.5). Refreshes must still never overlap: one in-flight promise per tab, and
 * a Web Lock across tabs.
 */
const REFRESH_URL = "/api/v1/auth/refresh";
const LOCK_NAME = "rb-auth-refresh";
export const CSRF_HEADER = { "X-CSRF-Guard": "1" } as const;

type Listener = (session: AuthResponse | null) => void;

let accessToken: string | null = null;
let inflight: Promise<AuthResponse | null> | null = null;
const listeners = new Set<Listener>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function setSession(session: AuthResponse): void {
  accessToken = session.accessToken;
  listeners.forEach((l) => l(session));
}

export function clearSession(): void {
  accessToken = null;
  listeners.forEach((l) => l(null));
}

export function onSessionChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Exchanges the refresh cookie for a new session, or resolves null when there is no valid session. */
export function refreshSession(): Promise<AuthResponse | null> {
  inflight ??= withCrossTabLock(doRefresh).finally(() => {
    inflight = null;
  });
  return inflight;
}

async function doRefresh(): Promise<AuthResponse | null> {
  try {
    const res = await fetch(REFRESH_URL, { method: "POST", headers: CSRF_HEADER, credentials: "same-origin" });
    if (!res.ok) {
      clearSession();
      return null;
    }
    const session = (await res.json()) as AuthResponse;
    setSession(session);
    return session;
  } catch {
    clearSession();
    return null;
  }
}

function withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  // The lock resolves with the callback's resolved value; the DOM typings nest the Promise, hence the cast.
  return locks ? (locks.request(LOCK_NAME, fn) as unknown as Promise<T>) : fn();
}

/** Test helper: reset module state between tests. */
export function resetSessionForTests(): void {
  accessToken = null;
  inflight = null;
  listeners.clear();
}

import { clearSession, getAccessToken, refreshSession } from "@/lib/auth/session";

import { ApiError } from "./errors";

interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  /** JSON-serialisable request body. */
  json?: unknown;
  /** Multipart body for file uploads; the browser sets the content type and boundary. */
  form?: FormData;
  /** Send the access token and refresh it on 401 (default true). */
  auth?: boolean;
}

/**
 * Calls the same-origin API (`/api/v1/**`). With `auth`, a 401 triggers one refresh and one retry; if refresh fails,
 * the session is cleared and the 401 is thrown.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { json, form, auth = true, headers, ...init } = options;

  const send = (token: string | null): Promise<Response> => {
    const h = new Headers(headers);
    h.set("Accept", "application/json");
    if (json !== undefined) h.set("Content-Type", "application/json");
    if (token) h.set("Authorization", `Bearer ${token}`);
    return fetch(path, {
      ...init,
      headers: h,
      credentials: "same-origin",
      body: form ?? (json === undefined ? undefined : JSON.stringify(json)),
    }).catch(() => {
      throw ApiError.network();
    });
  };

  let token = auth ? getAccessToken() : null;
  if (auth && !token) {
    token = (await refreshSession())?.accessToken ?? null;
  }

  let res = await send(token);
  if (auth && res.status === 401) {
    const renewed = await refreshSession();
    if (!renewed) {
      clearSession();
      throw await ApiError.fromResponse(res);
    }
    res = await send(renewed.accessToken);
  }

  if (!res.ok) throw await ApiError.fromResponse(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

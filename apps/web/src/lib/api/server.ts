import "server-only";

import { notFound } from "next/navigation";

import { resolveApiOrigin } from "@/lib/config";

/**
 * Server-side reads of public data only (SPEC-004 §2.4): no user token is ever sent. Always fresh, so owner edits show
 * at once. A 404 renders the localized not-found page; any other failure renders the localized error page.
 */
export async function publicGet<T>(path: string): Promise<T> {
  const res = await fetch(`${resolveApiOrigin()}/api/v1${path}`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`API request failed with status ${res.status}`);
  return (await res.json()) as T;
}

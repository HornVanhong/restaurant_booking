import "server-only";

import { resolveApiOrigin } from "@/lib/config";
import { isOpenNow } from "@/lib/hours/openNow";

import type { RestaurantDetail } from "./types";

/**
 * Open or closed right now for each listed restaurant, from its published hours (CHORE-024). The list API has no hours,
 * so this reads each restaurant's public page in parallel. A restaurant that cannot be read gets no badge rather than a
 * failed page.
 */
export async function openStatus(slugs: string[]): Promise<Record<string, boolean | undefined>> {
  const now = new Date();
  const entries = await Promise.all(
    slugs.map(async (slug): Promise<[string, boolean | undefined]> => {
      try {
        const res = await fetch(`${resolveApiOrigin()}/api/v1/restaurants/${encodeURIComponent(slug)}`, {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return [slug, undefined];
        const detail = (await res.json()) as RestaurantDetail;
        return [slug, isOpenNow(detail.openingHours, detail.timeZone, now)];
      } catch {
        return [slug, undefined];
      }
    }),
  );
  return Object.fromEntries(entries);
}

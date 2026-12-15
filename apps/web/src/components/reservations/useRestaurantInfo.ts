"use client";

import { useEffect, useState } from "react";

import { getRestaurant } from "@/lib/api/booking";

export interface RestaurantInfo {
  image: { url: string; altText: string | null } | null;
  locality: string | null;
  provinceCode: string | null;
  phone: string | null;
}

/** One request per restaurant per page load, however many reservations are at it. */
const requests = new Map<string, Promise<RestaurantInfo | null>>();

function load(slug: string): Promise<RestaurantInfo | null> {
  let request = requests.get(slug);
  if (!request) {
    request = getRestaurant(slug)
      .then((r) => {
        const image = r.images.find((i) => i.cover) ?? r.images[0] ?? null;
        return {
          image: image ? { url: image.url, altText: image.altText } : null,
          locality: r.address?.locality ?? null,
          provinceCode: r.address?.province?.code ?? null,
          phone: r.phone,
        };
      })
      // The card is complete without the photo and the address, so a failed lookup is not an error.
      .catch(() => null);
    requests.set(slug, request);
  }
  return request;
}

/** The public photo, place and phone number of a reservation's restaurant. `undefined` while loading. */
export function useRestaurantInfo(slug: string): RestaurantInfo | null | undefined {
  const [loaded, setLoaded] = useState<{ slug: string; info: RestaurantInfo | null } | null>(null);
  useEffect(() => {
    let stale = false;
    load(slug).then((info) => !stale && setLoaded({ slug, info }));
    return () => {
      stale = true;
    };
  }, [slug]);
  return loaded?.slug === slug ? loaded.info : undefined;
}

import { Suspense } from "react";

import { RestaurantList } from "@/components/owner/RestaurantList";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.title", "/owner");
}

export default function RestaurantListRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <RestaurantList />
    </Suspense>
  );
}

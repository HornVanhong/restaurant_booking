import { Suspense } from "react";

import { RestaurantReview } from "@/components/admin/RestaurantReview";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.nav.restaurants", "/admin/restaurants");
}

export default function AdminRestaurantRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <RestaurantReview />
    </Suspense>
  );
}

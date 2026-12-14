import { Suspense } from "react";

import { RestaurantList } from "@/components/admin/RestaurantList";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.nav.restaurants", "/admin/restaurants");
}

export default function AdminRestaurantsRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <RestaurantList />
    </Suspense>
  );
}

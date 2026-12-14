import { Suspense } from "react";

import { NewRestaurant } from "@/components/owner/NewRestaurant";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.newTitle", "/owner/restaurants/new");
}

export default function NewRestaurantRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <NewRestaurant />
    </Suspense>
  );
}

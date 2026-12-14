import { Suspense } from "react";

import { Cuisines } from "@/components/admin/Cuisines";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.nav.cuisines", "/admin/cuisines");
}

export default function CuisinesRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <Cuisines />
    </Suspense>
  );
}

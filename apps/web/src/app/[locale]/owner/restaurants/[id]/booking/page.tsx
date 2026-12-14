import { Suspense } from "react";

import { BookingRulesPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.booking", "/owner");
}

export default function BookingRulesRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <BookingRulesPage />
    </Suspense>
  );
}

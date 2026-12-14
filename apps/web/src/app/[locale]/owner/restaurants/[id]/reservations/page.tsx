import { Suspense } from "react";

import { ReservationsPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.reservations", "/owner");
}

export default function ReservationsRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <ReservationsPage />
    </Suspense>
  );
}

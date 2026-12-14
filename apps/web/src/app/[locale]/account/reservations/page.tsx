import { Suspense } from "react";

import { ReservationList } from "@/components/reservations/ReservationList";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("reservations.title", "/account/reservations");
}

export default function ReservationsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ReservationList />
    </Suspense>
  );
}

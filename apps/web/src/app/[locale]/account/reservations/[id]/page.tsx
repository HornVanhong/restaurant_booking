import { Suspense } from "react";

import { ReservationDetail } from "@/components/reservations/ReservationDetail";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("reservations.detailTitle", "/account/reservations");
}

export default function ReservationPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ReservationDetail />
    </Suspense>
  );
}

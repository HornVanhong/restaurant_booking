import { Suspense } from "react";

import { Reservations } from "@/components/admin/Reservations";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.nav.reservations", "/admin/reservations");
}

export default function AdminReservationsRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <Reservations />
    </Suspense>
  );
}

import { Suspense } from "react";

import { AlertsPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.alerts", "/owner");
}

export default function AlertsRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <AlertsPage />
    </Suspense>
  );
}

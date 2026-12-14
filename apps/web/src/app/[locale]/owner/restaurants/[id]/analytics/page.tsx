import { Suspense } from "react";

import { AnalyticsPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.analytics", "/owner");
}

export default function AnalyticsRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <AnalyticsPage />
    </Suspense>
  );
}

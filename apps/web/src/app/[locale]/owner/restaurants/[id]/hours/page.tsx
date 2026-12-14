import { Suspense } from "react";

import { HoursPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.hours", "/owner");
}

export default function HoursRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <HoursPage />
    </Suspense>
  );
}

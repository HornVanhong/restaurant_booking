import { Suspense } from "react";

import { TablesPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.tables", "/owner");
}

export default function TablesRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <TablesPage />
    </Suspense>
  );
}

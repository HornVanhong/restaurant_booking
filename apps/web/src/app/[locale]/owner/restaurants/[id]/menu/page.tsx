import { Suspense } from "react";

import { MenuPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.menu", "/owner");
}

export default function MenuRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <MenuPage />
    </Suspense>
  );
}

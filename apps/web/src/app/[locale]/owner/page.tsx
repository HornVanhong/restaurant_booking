import { Suspense } from "react";

import { OwnerView } from "@/components/account/AccountViews";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.title", "/owner");
}

export default function OwnerPage() {
  return (
    <Suspense fallback={<Loading />}>
      <OwnerView />
    </Suspense>
  );
}

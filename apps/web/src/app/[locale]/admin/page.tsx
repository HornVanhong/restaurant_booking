import { Suspense } from "react";

import { Overview } from "@/components/admin/Overview";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.title", "/admin");
}

export default function AdminRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <Overview />
    </Suspense>
  );
}

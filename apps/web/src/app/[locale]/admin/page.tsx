import { Suspense } from "react";

import { AdminView } from "@/components/account/AccountViews";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.title", "/admin");
}

export default function AdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AdminView />
    </Suspense>
  );
}

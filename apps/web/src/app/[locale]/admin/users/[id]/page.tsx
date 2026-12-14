import { Suspense } from "react";

import { UserPage } from "@/components/admin/UserPage";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.nav.users", "/admin/users");
}

export default function AdminUserRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <UserPage />
    </Suspense>
  );
}

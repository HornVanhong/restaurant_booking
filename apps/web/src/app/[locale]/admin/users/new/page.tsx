import { Suspense } from "react";

import { NewAdmin } from "@/components/admin/NewAdmin";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.users.newTitle", "/admin/users/new");
}

export default function NewAdminRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <NewAdmin />
    </Suspense>
  );
}

import { Suspense } from "react";

import { UserList } from "@/components/admin/UserList";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.nav.users", "/admin/users");
}

export default function AdminUsersRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <UserList />
    </Suspense>
  );
}

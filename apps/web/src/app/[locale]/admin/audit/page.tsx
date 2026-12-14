import { Suspense } from "react";

import { AuditLog } from "@/components/admin/AuditLog";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("admin.nav.audit", "/admin/audit");
}

export default function AuditRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <AuditLog />
    </Suspense>
  );
}

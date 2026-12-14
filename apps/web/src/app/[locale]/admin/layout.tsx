import { Suspense } from "react";

import { AdminShell } from "@/components/admin/AdminShell";
import { Loading } from "@/components/ui/Loading";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

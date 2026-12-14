import { Suspense } from "react";

import { RestaurantShell } from "@/components/owner/RestaurantShell";
import { Loading } from "@/components/ui/Loading";

export default function RestaurantLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <RestaurantShell>{children}</RestaurantShell>
    </Suspense>
  );
}

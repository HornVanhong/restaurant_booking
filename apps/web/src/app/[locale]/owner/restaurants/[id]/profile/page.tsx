import { Suspense } from "react";

import { ProfilePage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.profile", "/owner");
}

export default function ProfileRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfilePage />
    </Suspense>
  );
}

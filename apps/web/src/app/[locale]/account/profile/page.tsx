import { Suspense } from "react";

import { ProfileView } from "@/components/account/AccountViews";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("profile.title", "/account/profile");
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfileView />
    </Suspense>
  );
}

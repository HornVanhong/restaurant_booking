import { Suspense } from "react";

import { PhotosPage } from "@/components/owner/pages";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("owner.nav.photos", "/owner");
}

export default function PhotosRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <PhotosPage />
    </Suspense>
  );
}

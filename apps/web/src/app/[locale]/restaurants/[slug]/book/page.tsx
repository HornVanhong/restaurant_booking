import { Suspense } from "react";

import { ReviewView } from "@/components/booking/ReviewView";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";

export function generateMetadata() {
  return pageMetadata("booking.reviewTitle", "/restaurants");
}

export default function BookPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ReviewView />
    </Suspense>
  );
}

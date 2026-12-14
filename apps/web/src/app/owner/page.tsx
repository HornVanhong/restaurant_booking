import type { Metadata } from "next";

import { OwnerView } from "./OwnerView";

export const metadata: Metadata = { title: "My restaurants · Restaurant Booking Platform" };

export default function OwnerPage() {
  return <OwnerView />;
}

import type { Metadata } from "next";

import { AccountView } from "./AccountView";

export const metadata: Metadata = { title: "My account · Restaurant Booking Platform" };

export default function AccountPage() {
  return <AccountView />;
}

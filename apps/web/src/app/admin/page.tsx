import type { Metadata } from "next";

import { AdminView } from "./AdminView";

export const metadata: Metadata = { title: "Administration · Restaurant Booking Platform" };

export default function AdminPage() {
  return <AdminView />;
}

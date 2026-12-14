import type { Metadata } from "next";
import { Suspense } from "react";

import { RegisterForm } from "@/components/auth/RegisterForm";
import { AuthCard } from "@/components/ui/AuthCard";

export const metadata: Metadata = { title: "Create account · Restaurant Booking Platform" };

export default function RegisterPage() {
  return (
    <AuthCard title="Create your account" subtitle="Book tables, or list your restaurant.">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthCard>
  );
}

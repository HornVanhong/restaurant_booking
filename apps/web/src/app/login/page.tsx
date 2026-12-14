import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/components/auth/LoginForm";
import { AuthCard } from "@/components/ui/AuthCard";

export const metadata: Metadata = { title: "Sign in · Restaurant Booking Platform" };

export default function LoginPage() {
  return (
    <AuthCard title="Sign in" subtitle="Welcome back.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}

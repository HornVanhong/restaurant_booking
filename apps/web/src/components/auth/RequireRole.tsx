"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import type { Role } from "@/lib/auth/types";
import { ROLE_HOME } from "@/lib/auth/types";

import { useAuth } from "./AuthProvider";

/**
 * Client-side guard for signed-in pages. It only improves navigation: the API enforces every permission itself
 * (SPEC-001 §2.11).
 */
export function RequireRole({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { status, user, signingOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // After an explicit sign-out the caller navigates away; don't race it with a login redirect.
    if (status === "anonymous" && !signingOut) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, signingOut, router, pathname]);

  if (status === "loading" || status === "anonymous" || !user) {
    return (
      <p className="py-16 text-center text-stone-500" aria-busy="true">
        Loading…
      </p>
    );
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <section role="alert" className="mx-auto max-w-lg py-16 text-center">
        <h1 className="font-serif text-2xl text-stone-900">You don’t have access to this page</h1>
        <p className="mt-3 text-stone-600">This area is for a different type of account.</p>
        <Link href={ROLE_HOME[user.role]} className="mt-6 inline-block font-medium text-amber-800 underline">
          Go to your account
        </Link>
      </section>
    );
  }

  return <>{children}</>;
}

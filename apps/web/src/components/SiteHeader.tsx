"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/auth/AuthProvider";
import { ROLE_HOME } from "@/lib/auth/types";

const ROLE_LINK_LABEL = { CUSTOMER: "My account", RESTAURANT_OWNER: "My restaurants", ADMIN: "Administration" } as const;

export function SiteHeader() {
  const { status, user, logout } = useAuth();
  const router = useRouter();

  async function onSignOut() {
    await logout();
    router.replace("/");
  }

  return (
    <header className="border-b border-stone-200 bg-white/90 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="font-serif text-xl tracking-tight text-stone-900">
          Restaurant Booking
        </Link>
        <div className="flex items-center gap-2 text-sm">
          {status === "authenticated" && user ? (
            <>
              <Link href={ROLE_HOME[user.role]} className="rounded-lg px-3 py-2 font-medium text-stone-700 hover:bg-stone-100">
                {ROLE_LINK_LABEL[user.role]}
              </Link>
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg border border-stone-300 px-3 py-2 font-medium text-stone-900 hover:bg-stone-50"
              >
                Sign out
              </button>
            </>
          ) : status === "anonymous" ? (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 font-medium text-stone-700 hover:bg-stone-100">
                Sign in
              </Link>
              <Link href="/register" className="rounded-lg bg-stone-900 px-3 py-2 font-semibold text-white hover:bg-stone-800">
                Create account
              </Link>
            </>
          ) : null}
        </div>
      </nav>
    </header>
  );
}

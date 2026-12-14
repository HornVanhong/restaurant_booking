"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { RequireRole } from "@/components/auth/RequireRole";

const ROLE_LABEL = { CUSTOMER: "Customer", RESTAURANT_OWNER: "Restaurant owner", ADMIN: "Administrator" } as const;

export function AccountView() {
  return (
    <RequireRole>
      <AccountContent />
    </RequireRole>
  );
}

function AccountContent() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-12">
      <h1 className="font-serif text-3xl tracking-tight">My account</h1>
      <dl className="mt-6 grid gap-4 rounded-2xl border border-stone-200 bg-white p-6 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-stone-500">Email</dt>
          <dd className="mt-1 font-medium" data-testid="account-email">{user.email}</dd>
        </div>
        <div>
          <dt className="text-sm text-stone-500">Account type</dt>
          <dd className="mt-1 font-medium">{ROLE_LABEL[user.role]}</dd>
        </div>
      </dl>
      <section aria-labelledby="profile-heading" className="mt-8 rounded-2xl border border-stone-200 bg-white p-6">
        <h2 id="profile-heading" className="text-lg font-semibold">
          Profile
        </h2>
        <div className="mt-4">
          <ProfileForm user={user} />
        </div>
      </section>
    </div>
  );
}

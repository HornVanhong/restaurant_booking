"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { RequireRole } from "@/components/auth/RequireRole";

export function OwnerView() {
  return (
    <RequireRole roles={["RESTAURANT_OWNER"]}>
      <OwnerContent />
    </RequireRole>
  );
}

function OwnerContent() {
  const { user } = useAuth();
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="font-serif text-3xl tracking-tight">My restaurants</h1>
      <p className="mt-2 text-stone-600">Signed in as {user?.displayName}.</p>
      <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
        <p className="font-medium">You have no restaurants yet.</p>
        <p className="mt-1 text-sm text-stone-600">Adding a restaurant is not available yet.</p>
      </div>
    </div>
  );
}

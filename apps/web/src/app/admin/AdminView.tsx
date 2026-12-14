"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { RequireRole } from "@/components/auth/RequireRole";

export function AdminView() {
  return (
    <RequireRole roles={["ADMIN"]}>
      <AdminContent />
    </RequireRole>
  );
}

function AdminContent() {
  const { user } = useAuth();
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="font-serif text-3xl tracking-tight">Administration</h1>
      <p className="mt-2 text-stone-600">Signed in as {user?.email}.</p>
      <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
        <p className="font-medium">No administration tools are available yet.</p>
      </div>
    </div>
  );
}

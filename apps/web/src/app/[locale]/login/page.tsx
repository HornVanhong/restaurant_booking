import { Suspense } from "react";

import { LoginForm } from "@/components/auth/LoginForm";
import { AuthCard } from "@/components/ui/AuthCard";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

export function generateMetadata() {
  return pageMetadata("auth.signInTitle", "/login");
}

export default async function LoginPage() {
  const { t } = await getI18n();
  return (
    <AuthCard title={t("auth.signInTitle")} subtitle={t("auth.signInSubtitle")}>
      <Suspense fallback={<Loading />}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}

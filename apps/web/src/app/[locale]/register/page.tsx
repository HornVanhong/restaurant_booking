import { Suspense } from "react";

import { RegisterForm } from "@/components/auth/RegisterForm";
import { AuthCard } from "@/components/ui/AuthCard";
import { Loading } from "@/components/ui/Loading";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

export function generateMetadata() {
  return pageMetadata("auth.registerTitle", "/register");
}

export default async function RegisterPage() {
  const { t } = await getI18n();
  return (
    <AuthCard title={t("auth.registerTitle")} subtitle={t("auth.registerSubtitle")} wide>
      <Suspense fallback={<Loading />}>
        <RegisterForm />
      </Suspense>
    </AuthCard>
  );
}

import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { AuthCard } from "@/components/ui/AuthCard";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

export function generateMetadata() {
  return pageMetadata("reset.title", "/reset-password");
}

export default async function ResetPasswordRoute() {
  const { t } = await getI18n();
  return (
    <AuthCard title={t("reset.title")}>
      <ResetPasswordForm />
    </AuthCard>
  );
}

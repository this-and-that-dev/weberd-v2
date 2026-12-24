import { redirect } from "next/navigation";
import { AccountRecoveryForm } from "@/features/auth/account-recovery-form";
import { AuthPageShell } from "@/features/auth/auth-page-shell";
import { getCurrentSession } from "@/server/auth/session";

export default async function ChangePasswordPage() {
  const session = await getCurrentSession();

  if (session?.user?.id) {
    redirect("/");
  }

  return (
    <AuthPageShell
      title="비밀번호 변경"
      description="계정 정보를 확인한 뒤 새 비밀번호로 변경합니다."
      loginReturnHref="/login"
      showCardBrand={false}
      showDescription={false}
      showTopHeader
    >
      <AccountRecoveryForm mode="change-password" />
    </AuthPageShell>
  );
}

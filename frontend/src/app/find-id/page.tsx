import { redirect } from "next/navigation";
import { AccountRecoveryForm } from "@/features/auth/account-recovery-form";
import { AuthPageShell } from "@/features/auth/auth-page-shell";
import { getCurrentSession } from "@/server/auth/session";

export default async function FindIdPage() {
  const session = await getCurrentSession();

  if (session?.user?.id) {
    redirect("/");
  }

  return (
    <AuthPageShell
      title="아이디 찾기"
      description="이름과 핸드폰번호 또는 이메일로 가입 아이디를 확인합니다."
      loginReturnHref="/login"
      showCardBrand={false}
      showDescription={false}
      showTopHeader
    >
      <AccountRecoveryForm mode="find-id" />
    </AuthPageShell>
  );
}

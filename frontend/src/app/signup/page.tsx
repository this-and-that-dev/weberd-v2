import { redirect } from "next/navigation";
import { AuthPageShell } from "@/features/auth/auth-page-shell";
import { CredentialsAuthForm } from "@/features/auth/credentials-auth-form";
import { normalizeCallbackUrl } from "@/lib/auth/callback-url";
import { getCurrentSession } from "@/server/auth/session";

type SignupPageProps = {
  searchParams: Promise<{
    callbackUrl?: string;
  }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const [params, session] = await Promise.all([searchParams, getCurrentSession()]);
  const callbackUrl = normalizeCallbackUrl(params.callbackUrl) ?? "/projects";

  if (session?.user?.id) {
    redirect(callbackUrl);
  }

  return (
    <AuthPageShell
      title="회원가입"
      description="ERD 설계를 시작할 계정을 만듭니다."
      loginReturnHref={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}
      showCardBrand={false}
      showDescription={false}
      showTopHeader
    >
      <CredentialsAuthForm mode="register" callbackUrl={callbackUrl} />
    </AuthPageShell>
  );
}

import { redirect } from "next/navigation";
import { AuthPageShell } from "@/features/auth/auth-page-shell";
import { CredentialsAuthForm } from "@/features/auth/credentials-auth-form";
import { normalizeCallbackUrl } from "@/lib/auth/callback-url";
import { getCurrentSession } from "@/server/auth/session";

type LoginPageContentProps = {
  defaultCallbackUrl: string;
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
    passwordChanged?: string;
    registered?: string;
    verified?: string;
    verification?: string;
  }>;
};

export async function LoginPageContent({ defaultCallbackUrl, searchParams }: LoginPageContentProps) {
  const [params, session] = await Promise.all([searchParams, getCurrentSession()]);
  const callbackUrl = normalizeCallbackUrl(params.callbackUrl ?? defaultCallbackUrl) ?? "/projects";

  if (session?.user?.id) {
    redirect(callbackUrl);
  }

  return (
    <AuthPageShell title="로그인" description="웹 기반 ERD 설계 작업공간" showCardBrand={false} showDescription={false} showTopHeader>
      {params.error ? (
        <p className="mt-5 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
          아이디 또는 비밀번호를 다시 확인하세요.
        </p>
      ) : null}

      {params.registered ? (
        <p className="mt-5 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-sm text-[var(--success-text)]">
          회원가입이 완료되었습니다. 로그인하면 바로 이용할 수 있습니다.
        </p>
      ) : null}

      {params.verified ? (
        <p className="mt-5 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-sm text-[var(--success-text)]">
          이메일 인증이 완료되었습니다. 로그인해 주세요.
        </p>
      ) : null}

      {params.verification ? (
        <p className="mt-5 rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]">
          인증 링크가 유효하지 않거나 만료되었습니다.
        </p>
      ) : null}

      {params.passwordChanged ? (
        <p className="mt-5 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2 text-sm text-[var(--success-text)]">
          비밀번호가 변경되었습니다. 새 비밀번호로 로그인하세요.
        </p>
      ) : null}

      <CredentialsAuthForm mode="login" callbackUrl={callbackUrl} />
    </AuthPageShell>
  );
}

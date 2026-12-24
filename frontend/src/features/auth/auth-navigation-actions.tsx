import { ArrowLeft, UserPlus } from "lucide-react";
import Link from "next/link";

export function AuthLoginReturnLink({ href = "/login" }: { href?: string }) {
  return (
    <Link className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-text-secondary hover:text-accent" href={href}>
      <ArrowLeft size={16} aria-hidden />
      로그인으로 돌아가기
    </Link>
  );
}

export function AuthSignupAction({ href }: { href: string }) {
  return (
    <Link
      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-primary transition hover:bg-surface-muted"
      href={href}
    >
      <UserPlus size={16} aria-hidden />
      처음이라면 바로 시작하기
    </Link>
  );
}

export function AuthSignupPrompt({ href }: { href: string }) {
  return (
    <div className="flex min-h-20 flex-col items-center justify-center text-center text-sm text-text-secondary">
      계정이 없나요?{" "}
      <Link className="mt-2 inline-flex rounded-full bg-[var(--accent-muted)] px-2.5 py-1 font-semibold text-accent hover:underline" href={href}>
        처음이라면 바로 시작하기
      </Link>
    </div>
  );
}

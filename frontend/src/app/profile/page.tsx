import { UserCircle2, Save } from "lucide-react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { ProfileAvatarField } from "@/features/account/profile-avatar-field";
import { prisma } from "@/lib/db/prisma";
import { decryptUserPii } from "@/lib/security/user-pii-crypto.mjs";
import { updateProfileAction } from "@/server/actions/account";
import { getCurrentSession, requireUser } from "@/server/auth/session";

type ProfilePageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const session = await getCurrentSession();
  const params = await searchParams;
  const message = params.success === "1" ? "내정보가 저장되었습니다." : params.error ? decodeURIComponent(params.error) : undefined;

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await requireUser("/profile");
  const profile = await prisma.user.findUnique({
    where: {
      id: user.id,
    },
    select: {
      name: true,
      image: true,
      loginId: true,
      emailEncrypted: true,
      phoneNumberEncrypted: true,
    },
  });

  if (!profile) {
    redirect("/login");
  }

  const decryptedEmail = profile.emailEncrypted ? decryptUserPii(profile.emailEncrypted) : "";
  const additionalEmail = decryptedEmail && decryptedEmail === profile.loginId ? "" : decryptedEmail;
  const email = profile.loginId;
  const phoneNumber = profile.phoneNumberEncrypted ? decryptUserPii(profile.phoneNumberEncrypted) : "";

  return (
    <AppShell user={{ ...user, image: profile.image }}>
      <main className="flex min-h-0 flex-1 justify-center p-4">
        <section className="w-full max-w-3xl rounded-lg border border-border-subtle bg-surface p-5">
          <div className="flex items-start gap-3">
            <div className="mt-1 flex size-10 items-center justify-center rounded-md bg-text-primary text-surface">
              <UserCircle2 size={20} aria-hidden />
            </div>
            <div>
              <h1 className="text-xl font-bold">내정보</h1>
              <p className="mt-1 text-sm text-text-secondary">회원가입 정보를 조회하고 기본 항목을 수정할 수 있습니다.</p>
            </div>
          </div>

          {message ? (
            <p className="mt-4 rounded-md border border-[var(--info-border)] bg-[var(--info-bg)] px-3 py-2 text-sm text-[var(--info-text)]">
              {message}
            </p>
          ) : null}

          <form action={updateProfileAction} className="mt-4 space-y-5">
            <ProfileAvatarField email={email} initialImage={profile.image} name={profile.name} />

            <label className="block">
              <span className="text-sm font-semibold">이름</span>
              <input
                required
                autoComplete="name"
                className="mt-2 h-11 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                name="name"
                defaultValue={profile.name}
                type="text"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold">추가 이메일</span>
              <input
                autoComplete="email"
                className="mt-2 h-11 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                defaultValue={additionalEmail}
                placeholder="예: recovery@example.com"
                name="email"
                type="email"
                required={false}
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold">휴대폰번호</span>
              <input
                autoComplete="tel"
                inputMode="numeric"
                maxLength={13}
                className="mt-2 h-11 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                name="phoneNumber"
                placeholder="예: 010-1234-5678"
                defaultValue={phoneNumber}
                type="text"
                required={false}
              />
            </label>

            <div className="grid gap-4 rounded-md border border-dashed border-border-subtle bg-surface-muted p-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold">새 비밀번호</span>
                <input
                  autoComplete="new-password"
                  className="mt-2 h-11 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                  name="newPassword"
                  placeholder="변경 시에만 입력"
                  type="password"
                />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">새 비밀번호 확인</span>
                <input
                  autoComplete="new-password"
                  className="mt-2 h-11 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                  name="newPasswordConfirm"
                  placeholder="변경 시에만 입력"
                  type="password"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
              <button
                className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700"
                type="submit"
              >
                <Save size={16} aria-hidden />
                저장
              </button>
            </div>
          </form>
        </section>
      </main>
    </AppShell>
  );
}

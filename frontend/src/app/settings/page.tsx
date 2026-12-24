import { Settings } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { SettingsForm } from "@/features/account/settings-form";
import { requireUser } from "@/server/auth/session";

export default async function SettingsPage() {
  const user = await requireUser("/settings");

  return (
    <AppShell user={user}>
      <main className="flex min-h-0 flex-1 justify-center p-4">
        <section className="w-full max-w-3xl rounded-lg border border-border-subtle bg-surface p-5">
          <div className="flex items-start gap-3">
            <div className="mt-1 flex size-10 items-center justify-center rounded-md bg-text-primary text-surface">
              <Settings size={20} aria-hidden />
            </div>
            <div>
              <h1 className="text-xl font-bold">설정</h1>
              <p className="mt-1 text-sm text-text-secondary">다크모드 동작을 관리합니다.</p>
            </div>
          </div>

          <div className="mt-4">
            <SettingsForm />
          </div>
        </section>
      </main>
    </AppShell>
  );
}

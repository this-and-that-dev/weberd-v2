import releasesData from "@/data/releases/releases.json";
import { AppShell } from "@/components/layout/app-shell";
import { ReleaseNotesList } from "@/features/release-notes/release-notes-list";
import type { ReleaseNote } from "@/features/release-notes/release-notes-types";
import { requireUser } from "@/server/auth/session";

export default async function UpdatesPage() {
  const user = await requireUser("/updates");
  const releases = releasesData.releases as ReleaseNote[];

  return (
    <AppShell user={user}>
      <main className="min-h-[calc(100dvh-3.5rem)] overflow-auto p-4 sm:p-6">
        <ReleaseNotesList releases={releases} />
      </main>
    </AppShell>
  );
}

import { AppShell } from "@/components/layout/app-shell";
import { QaResultsForbiddenState } from "@/features/qa-results/qa-results-forbidden";
import { QaResultsList } from "@/features/qa-results/qa-results-list";
import { requireUser } from "@/server/auth/session";
import { canUserViewQaResults } from "@/server/qa-results/auth";
import { listQaRuns } from "@/server/qa-results/queries";

type QaResultsPageProps = {
  searchParams: Promise<{
    decision?: string;
    q?: string;
    source?: string;
  }>;
};

export default async function QaResultsPage({ searchParams }: QaResultsPageProps) {
  const user = await requireUser("/qa-results");
  const canView = await canUserViewQaResults(user.id);

  if (!canView) {
    return (
      <AppShell user={user}>
        <main className="min-h-[calc(100dvh-3.5rem)] overflow-auto p-4 sm:p-6">
          <QaResultsForbiddenState />
        </main>
      </AppShell>
    );
  }

  const filters = await searchParams;
  const runs = await listQaRuns({
    decision: filters.decision,
    query: filters.q,
    source: filters.source,
  });

  return (
    <AppShell user={user}>
      <main className="min-h-[calc(100dvh-3.5rem)] overflow-auto p-4 sm:p-6">
        <QaResultsList
          items={runs.map((run) => ({
            ...run,
            createdAt: run.createdAt.toISOString(),
          }))}
          searchParams={filters}
        />
      </main>
    </AppShell>
  );
}

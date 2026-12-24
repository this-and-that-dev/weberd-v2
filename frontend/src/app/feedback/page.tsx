import { AppShell } from "@/components/layout/app-shell";
import { FeedbackList } from "@/features/feedback/feedback-list";
import { toFeedbackListItemView } from "@/features/feedback/feedback-list-item";
import { requireUser } from "@/server/auth/session";
import { listFeedbackItems } from "@/server/feedback/queries";
import { canUserViewQaResults } from "@/server/qa-results/auth";

type FeedbackPageProps = {
  searchParams: Promise<{
    q?: string;
    severity?: string;
    status?: string;
    type?: string;
  }>;
};

export default async function FeedbackPage({ searchParams }: FeedbackPageProps) {
  const user = await requireUser("/feedback");
  const filters = await searchParams;
  const initialStatus = filters.status ?? "NEW";
  const [items, canViewQaResults] = await Promise.all([
    listFeedbackItems({
      query: filters.q,
      severity: filters.severity,
      status: initialStatus,
      type: filters.type,
    }),
    canUserViewQaResults(user.id),
  ]);

  return (
    <AppShell user={user}>
      <main className="min-h-[calc(100dvh-3.5rem)] overflow-auto p-4 sm:p-6">
        <FeedbackList
          canViewQaResults={canViewQaResults}
          items={items.map(toFeedbackListItemView)}
          searchParams={{ ...filters, status: initialStatus }}
        />
      </main>
    </AppShell>
  );
}

import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { FeedbackDetail } from "@/features/feedback/feedback-detail";
import { requireUser } from "@/server/auth/session";
import { getFeedbackDetail } from "@/server/feedback/queries";
import {
  getFeedbackReviewPermissionForUser,
  listFeedbackReviewScopeDocuments,
} from "@/server/feedback/reviews";

type FeedbackDetailPageProps = {
  params: Promise<{
    feedbackId: string;
  }>;
  searchParams: Promise<{
    from?: string;
  }>;
};

export default async function FeedbackDetailPage({ params, searchParams }: FeedbackDetailPageProps) {
  const { feedbackId } = await params;
  const filters = await searchParams;
  const user = await requireUser(`/feedback/${feedbackId}`);
  const [feedback, reviewPermission] = await Promise.all([
    getFeedbackDetail(feedbackId),
    getFeedbackReviewPermissionForUser(user.id),
  ]);

  if (!feedback) {
    notFound();
  }

  const scopeDocuments = reviewPermission.canApproveReviewResult
    ? await listFeedbackReviewScopeDocuments()
    : [];

  return (
    <AppShell user={user}>
      <main className="min-h-[calc(100dvh-3.5rem)] overflow-auto p-4 sm:p-6">
        <FeedbackDetail
          currentUserId={user.id}
          feedback={feedback}
          listReturnPath={getFeedbackListReturnPath(filters.from)}
          reviewPermission={reviewPermission}
          scopeDocuments={scopeDocuments}
        />
      </main>
    </AppShell>
  );
}

function getFeedbackListReturnPath(value?: string) {
  if (!value) {
    return "/feedback";
  }

  try {
    const url = new URL(value, "https://weberd.local");

    if (url.origin !== "https://weberd.local" || url.pathname !== "/feedback") {
      return "/feedback";
    }

    return `${url.pathname}${url.search}`;
  } catch {
    return "/feedback";
  }
}

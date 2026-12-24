import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { QaResultsForbiddenState } from "@/features/qa-results/qa-results-forbidden";
import { QaRunDetail, type QaArtifactView } from "@/features/qa-results/qa-run-detail";
import { requireUser } from "@/server/auth/session";
import { canUserViewQaResults } from "@/server/qa-results/auth";
import { getQaRunDetail } from "@/server/qa-results/queries";

type QaResultDetailPageProps = {
  params: Promise<{
    qaRunId: string;
  }>;
};

function toArtifactView(artifact: {
  captureScope: QaArtifactView["captureScope"];
  createdAt: Date;
  deleteReason: string | null;
  deletedAt: Date | null;
  expiresAt: Date;
  fileSizeBytes: number;
  id: string;
  metadata: unknown;
  mimeType: string;
  qaRunId: string;
  title: string;
  type: QaArtifactView["type"];
}): QaArtifactView {
  return {
    captureScope: artifact.captureScope,
    createdAt: artifact.createdAt.toISOString(),
    deleteReason: artifact.deleteReason,
    deletedAt: artifact.deletedAt ? artifact.deletedAt.toISOString() : null,
    expiresAt: artifact.expiresAt.toISOString(),
    fileSizeBytes: artifact.fileSizeBytes,
    id: artifact.id,
    metadata:
      artifact.metadata && typeof artifact.metadata === "object" && !Array.isArray(artifact.metadata)
        ? (artifact.metadata as Record<string, unknown>)
        : null,
    mimeType: artifact.mimeType,
    qaRunId: artifact.qaRunId,
    title: artifact.title,
    type: artifact.type,
  };
}

export default async function QaResultDetailPage({ params }: QaResultDetailPageProps) {
  const { qaRunId } = await params;
  const user = await requireUser(`/qa-results/${encodeURIComponent(qaRunId)}`);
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

  const run = await getQaRunDetail(qaRunId);
  if (!run) {
    notFound();
  }

  return (
    <AppShell user={user}>
      <main className="min-h-[calc(100dvh-3.5rem)] overflow-auto p-4 sm:p-6">
        <QaRunDetail
          run={{
            createdAt: run.createdAt.toISOString(),
            createdBy: run.createdBy,
            failedCount: run.failedCount,
            finalDecision: run.finalDecision,
            id: run.id,
            issueCount: run.issueCount,
            issues: run.issues.map((issue) => ({
              actualResult: issue.actualResult,
              artifacts: issue.artifacts.map(toArtifactView),
              consoleErrorSummary: issue.consoleErrorSummary,
              createdAt: issue.createdAt.toISOString(),
              expectedResult: issue.expectedResult,
              id: issue.id,
              isE2eTestCandidate: issue.isE2eTestCandidate,
              isIntegrationTestCandidate: issue.isIntegrationTestCandidate,
              needsUnitTest: issue.needsUnitTest,
              networkErrorSummary: issue.networkErrorSummary,
              reproductionSteps: issue.reproductionSteps,
              severity: issue.severity,
              targetArea: issue.targetArea,
              testIdentifier: issue.testIdentifier,
              title: issue.title,
            })),
            passedCount: run.passedCount,
            runLevelArtifacts: run.runLevelArtifacts.map(toArtifactView),
            scopeDocumentCommitHash: run.scopeDocumentCommitHash,
            scopeDocumentContentHash: run.scopeDocumentContentHash,
            scopeDocumentPath: run.scopeDocumentPath,
            skippedCount: run.skippedCount,
            source: run.source,
            sourceRef: run.sourceRef,
            status: run.status,
            summary: run.summary,
            target: run.target,
            totalCount: run.totalCount,
            unitTestCandidates: run.unitTestCandidates,
          }}
        />
      </main>
    </AppShell>
  );
}

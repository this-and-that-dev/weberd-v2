import type { Prisma, QaRunSource } from "@prisma/client";
import { validateQaRunPayload } from "@/features/qa-results/qa-results-policy.mjs";
import { prisma } from "@/lib/db/prisma";

export async function createQaRunFromInternalApi(
  payload: unknown,
  options: { channelSource?: QaRunSource | null; now?: Date } = {},
) {
  const validated = validateQaRunPayload(payload, options);

  if (!validated.ok) {
    return {
      error: validated.error,
      ok: false as const,
      status: 400 as const,
    };
  }

  const data = validated.value;

  const created = await prisma.$transaction(async (tx) => {
    const qaRun = await tx.qaRun.create({
      data: {
        createdBy: data.createdBy,
        failedCount: data.failedCount,
        finalDecision: data.finalDecision,
        issueCount: data.issueCount,
        passedCount: data.passedCount,
        scopeDocumentCommitHash: data.scopeDocumentCommitHash,
        scopeDocumentContentHash: data.scopeDocumentContentHash,
        scopeDocumentPath: data.scopeDocumentPath,
        skippedCount: data.skippedCount,
        source: data.source,
        sourceRef: data.sourceRef,
        status: data.status,
        summary: data.summary,
        target: data.target,
        totalCount: data.totalCount,
        unitTestCandidates: data.unitTestCandidates as Prisma.InputJsonValue,
      },
    });

    for (const issue of data.issues) {
      const createdIssue = await tx.qaIssue.create({
        data: {
          actualResult: issue.actualResult,
          consoleErrorSummary: issue.consoleErrorSummary,
          expectedResult: issue.expectedResult,
          isE2eTestCandidate: issue.isE2eTestCandidate,
          isIntegrationTestCandidate: issue.isIntegrationTestCandidate,
          needsUnitTest: issue.needsUnitTest,
          networkErrorSummary: issue.networkErrorSummary,
          qaRunId: qaRun.id,
          reproductionSteps: issue.reproductionSteps,
          severity: issue.severity,
          targetArea: issue.targetArea,
          testIdentifier: issue.testIdentifier,
          title: issue.title,
        },
      });

      if (issue.artifacts.length > 0) {
        await tx.qaArtifact.createMany({
          data: issue.artifacts.map((artifact) => ({
            captureScope: artifact.captureScope,
            expiresAt: artifact.expiresAt,
            filePath: artifact.filePath,
            fileSizeBytes: artifact.fileSizeBytes,
            metadata: (artifact.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
            mimeType: artifact.mimeType,
            qaIssueId: createdIssue.id,
            qaRunId: qaRun.id,
            title: artifact.title,
            type: artifact.type,
          })),
        });
      }
    }

    if (data.artifacts.length > 0) {
      await tx.qaArtifact.createMany({
        data: data.artifacts.map((artifact) => ({
          captureScope: artifact.captureScope,
          expiresAt: artifact.expiresAt,
          filePath: artifact.filePath,
          fileSizeBytes: artifact.fileSizeBytes,
          metadata: (artifact.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
          mimeType: artifact.mimeType,
          qaRunId: qaRun.id,
          title: artifact.title,
          type: artifact.type,
        })),
      });
    }

    return qaRun;
  });

  return {
    ok: true as const,
    qaRun: created,
  };
}

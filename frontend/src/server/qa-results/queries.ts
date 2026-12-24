import type { Prisma, QaFinalDecision, QaRunSource } from "@prisma/client";
import { sortQaIssues, type QaUnitTestCandidate } from "@/features/qa-results/qa-results-policy.mjs";
import { prisma } from "@/lib/db/prisma";

export type QaRunListFilters = {
  decision?: string;
  query?: string;
  source?: string;
};

export async function listQaRuns(filters: QaRunListFilters = {}) {
  const decision = parseDecision(filters.decision);
  const source = parseSource(filters.source);
  const query = filters.query?.trim();

  const where: Prisma.QaRunWhereInput = {
    ...(decision ? { finalDecision: decision } : {}),
    ...(source ? { source } : {}),
    ...(query
      ? {
          OR: [
            { target: { contains: query, mode: "insensitive" } },
            { scopeDocumentPath: { contains: query, mode: "insensitive" } },
            { summary: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  return prisma.qaRun.findMany({
    where,
    orderBy: {
      createdAt: "desc",
    },
    take: 100,
    select: {
      createdAt: true,
      createdBy: true,
      failedCount: true,
      finalDecision: true,
      id: true,
      issueCount: true,
      passedCount: true,
      scopeDocumentPath: true,
      skippedCount: true,
      source: true,
      status: true,
      target: true,
      totalCount: true,
    },
  });
}

export async function getQaRunDetail(qaRunId: string) {
  const run = await prisma.qaRun.findUnique({
    where: {
      id: qaRunId,
    },
    include: {
      artifacts: {
        orderBy: {
          createdAt: "asc",
        },
      },
      issues: {
        include: {
          artifacts: {
            orderBy: {
              createdAt: "asc",
            },
          },
        },
      },
    },
  });

  if (!run) {
    return null;
  }

  return {
    ...run,
    issues: sortQaIssues(run.issues),
    runLevelArtifacts: run.artifacts.filter((artifact) => artifact.qaIssueId === null),
    unitTestCandidates: parseStoredUnitTestCandidates(run.unitTestCandidates),
  };
}

export async function getQaArtifactRecord(qaRunId: string, artifactId: string) {
  return prisma.qaArtifact.findFirst({
    where: {
      id: artifactId,
      qaRunId,
    },
  });
}

function parseDecision(value?: string): QaFinalDecision | null {
  if (value === "PASS" || value === "CONDITIONAL_PASS" || value === "FAIL" || value === "NEEDS_SCOPE_DOCUMENT") {
    return value;
  }

  return null;
}

function parseSource(value?: string): QaRunSource | null {
  if (value === "CODEX_COMMAND" || value === "QA_CLI" || value === "MANUAL_IMPORT") {
    return value;
  }

  return null;
}

function parseStoredUnitTestCandidates(raw: unknown): QaUnitTestCandidate[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((entry) => {
      if (typeof entry === "string" && entry.trim()) {
        return { title: entry.trim() };
      }
      if (entry && typeof entry === "object" && "title" in entry && typeof entry.title === "string") {
        const note = "note" in entry && typeof entry.note === "string" ? entry.note : undefined;
        return note ? { note, title: entry.title } : { title: entry.title };
      }
      return null;
    })
    .filter((item): item is QaUnitTestCandidate => item !== null);
}

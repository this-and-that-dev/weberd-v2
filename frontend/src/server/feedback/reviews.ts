import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  FeedbackReviewApprovalStatus,
  FeedbackReviewScopeDocumentSource,
  FeedbackReviewStatus,
  FeedbackStatus,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const FEEDBACK_REVIEW_NO_CHANGE_MARKER = "__FEEDBACK_REVIEW_NO_CHANGE__";

export type FeedbackReviewPermission = {
  canApproveReviewResult: boolean;
  canCommentReview: boolean;
  canRequestReview: boolean;
  canViewReview: boolean;
};

const emptyPermission: FeedbackReviewPermission = {
  canApproveReviewResult: false,
  canCommentReview: false,
  canRequestReview: false,
  canViewReview: false,
};

export async function getFeedbackReviewPermissionForUser(userId?: string | null): Promise<FeedbackReviewPermission> {
  if (!userId) {
    return emptyPermission;
  }

  const permission = await prisma.feedbackReviewerPermission.findUnique({
    where: {
      userId,
    },
    select: {
      canApproveReviewResult: true,
      canCommentReview: true,
      canRequestReview: true,
      canViewReview: true,
    },
  });

  return permission ?? emptyPermission;
}

export async function requireFeedbackReviewPermission(
  userId: string,
  permissionName: keyof FeedbackReviewPermission,
) {
  const permission = await getFeedbackReviewPermissionForUser(userId);

  if (!permission[permissionName]) {
    throw new Error("피드백 검토 권한이 없습니다.");
  }

  return permission;
}

function assertFeedbackReviewEditable<T extends { feedback: { status: FeedbackStatus } | null }>(
  review: T | null,
): asserts review is T {
  if (!review) {
    throw new Error("검토 라운드를 찾을 수 없습니다.");
  }

  if (review.feedback?.status === FeedbackStatus.RESOLVED) {
    throw new Error("처리 완료된 피드백은 수정할 수 없습니다.");
  }
}

export async function createNextFeedbackReviewRound({
  feedbackId,
  reviewInstruction,
  userId,
}: {
  feedbackId: string;
  reviewInstruction?: string | null;
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canRequestReview");

  const feedback = await prisma.feedback.findUnique({
    where: {
      id: feedbackId,
    },
    select: {
      description: true,
      expectedBehavior: true,
      id: true,
      locationDescription: true,
      reviewedAt: true,
      status: true,
      title: true,
    },
  });

  if (!feedback) {
    throw new Error("제보를 찾을 수 없습니다.");
  }
  assertFeedbackReviewEditable({ feedback });

  const result = await prisma.feedbackReview.aggregate({
    where: {
      feedbackId,
    },
    _max: {
      round: true,
    },
  });
  const round = (result._max.round ?? 0) + 1;
  const now = new Date();

  const review = await prisma.$transaction(async (tx) => {
    if (feedback.status === FeedbackStatus.NEW) {
      await tx.feedback.update({
        where: {
          id: feedbackId,
        },
        data: {
          reviewedAt: feedback.reviewedAt ?? now,
          status: FeedbackStatus.REVIEWING,
        },
      });
    }

    return tx.feedbackReview.create({
      data: {
        createdByUserId: userId,
        feedbackId,
        round,
        status: FeedbackReviewStatus.REQUESTED,
        summary: createFeedbackReviewRequestSummary(feedback, reviewInstruction),
      },
    });
  });

  return prepareFeedbackReviewScope(review.id);
}

export async function addFeedbackReviewEntry({
  authorName,
  content,
  requestRerun,
  reviewId,
  stage,
  userId,
}: {
  authorName?: string | null;
  content: string;
  requestRerun: boolean;
  reviewId: string;
  stage: "REVIEW" | "PROGRESS_TEST" | "APPLY";
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canCommentReview");

  const review = await prisma.feedbackReview.findUnique({
    where: {
      id: reviewId,
    },
    select: {
      feedback: {
        select: {
          status: true,
        },
      },
      feedbackId: true,
    },
  });

  assertFeedbackReviewEditable(review);

  const entry = await prisma.$transaction(async (tx) =>
    createFeedbackReviewEntry(tx, {
      authorId: userId,
      authorKind: "USER",
      authorNameSnapshot: authorName?.trim() || null,
      content,
      metadata: {
        requestRerun,
      },
      reviewId,
      stage,
      type: "USER_FEEDBACK",
    }),
  );

  if (requestRerun) {
    await createNextFeedbackReviewRound({
      feedbackId: review.feedbackId,
      userId,
    });
  }

  return entry;
}

async function createFeedbackReviewEntry(
  tx: Pick<typeof prisma, "feedbackReviewEntry">,
  {
    authorId,
    authorKind,
    authorNameSnapshot,
    content,
    metadata,
    reviewId,
    stage,
    type,
  }: {
    authorId?: string | null;
    authorKind: "AI" | "SYSTEM" | "USER";
    authorNameSnapshot?: string | null;
    content: string;
    metadata?: Prisma.InputJsonValue | null;
    reviewId: string;
    stage: "REVIEW" | "PROGRESS_TEST" | "APPLY";
    type: "AI_RESPONSE" | "APPROVAL_DECISION" | "FIX_RESULT" | "STAGE_TRANSITION" | "TEST_RESULT" | "USER_FEEDBACK";
  },
) {
  return tx.feedbackReviewEntry.create({
    data: {
      authorId,
      authorKind,
      authorNameSnapshot,
      content,
      metadata: metadata ?? undefined,
      reviewId,
      stage,
      type,
    },
  });
}

export async function deleteFeedbackReviewEntry({
  entryId,
  userId,
}: {
  entryId: string;
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canCommentReview");

  const entry = await prisma.feedbackReviewEntry.findUnique({
    where: {
      id: entryId,
    },
    select: {
      authorId: true,
      createdAt: true,
      deletedAt: true,
      reviewId: true,
      type: true,
      review: {
        select: {
          feedback: {
            select: {
              status: true,
            },
          },
          feedbackId: true,
        },
      },
    },
  });

  if (!entry || entry.deletedAt) {
    throw new Error("검토 피드백을 찾을 수 없습니다.");
  }
  assertFeedbackReviewEditable(entry.review);

  if (entry.authorId !== userId || entry.type !== "USER_FEEDBACK") {
    throw new Error("자신이 남긴 검토 피드백만 삭제할 수 있습니다.");
  }

  const laterOtherAuthorEntry = await assertFeedbackReviewEntryHasNoLaterOtherAuthor(entry);

  if (laterOtherAuthorEntry) {
    throw new Error("답변 또는 후속 기록이 남은 피드백은 삭제할 수 없습니다.");
  }

  await prisma.feedbackReviewEntry.update({
    where: {
      id: entryId,
      authorId: userId,
    },
    data: {
      deletedAt: new Date(),
      deletedByUserId: userId,
      deleteReason: "작성자 삭제",
    },
  });

  return {
    feedbackId: entry.review.feedbackId,
  };
}

export async function updateFeedbackReviewEntry({
  content,
  entryId,
  userId,
}: {
  content: string;
  entryId: string;
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canCommentReview");

  const entry = await prisma.feedbackReviewEntry.findUnique({
    where: {
      id: entryId,
    },
    select: {
      authorId: true,
      createdAt: true,
      deletedAt: true,
      reviewId: true,
      type: true,
      review: {
        select: {
          feedback: {
            select: {
              status: true,
            },
          },
          feedbackId: true,
        },
      },
    },
  });

  if (!entry || entry.deletedAt) {
    throw new Error("검토 피드백을 찾을 수 없습니다.");
  }
  assertFeedbackReviewEditable(entry.review);

  if (entry.authorId !== userId || entry.type !== "USER_FEEDBACK") {
    throw new Error("자신이 남긴 검토 피드백만 수정할 수 있습니다.");
  }

  const laterOtherAuthorEntry = await assertFeedbackReviewEntryHasNoLaterOtherAuthor(entry);

  if (laterOtherAuthorEntry) {
    throw new Error("답변 또는 후속 기록이 남은 피드백은 수정할 수 없습니다.");
  }

  await prisma.feedbackReviewEntry.update({
    where: {
      id: entryId,
      authorId: userId,
    },
    data: {
      content,
    },
  });

  return {
    feedbackId: entry.review.feedbackId,
  };
}

async function assertFeedbackReviewEntryHasNoLaterOtherAuthor(entry: {
  authorId: string | null;
  createdAt: Date;
  reviewId: string;
}) {
  return prisma.feedbackReviewEntry.findFirst({
    where: {
      reviewId: entry.reviewId,
      authorId: {
        not: entry.authorId,
      },
      createdAt: {
        gt: entry.createdAt,
      },
      deletedAt: null,
    },
    select: {
      id: true,
    },
  });
}

export async function deletePendingFeedbackReview({
  reviewId,
  userId,
}: {
  reviewId: string;
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canRequestReview");

  const review = await prisma.feedbackReview.findUnique({
    where: {
      id: reviewId,
    },
    select: {
      feedback: {
        select: {
          status: true,
        },
      },
      feedbackId: true,
      status: true,
    },
  });

  assertFeedbackReviewEditable(review);

  if (
    review.status !== FeedbackReviewStatus.REQUESTED &&
    review.status !== FeedbackReviewStatus.NEEDS_SCOPE_DOCUMENT
  ) {
    throw new Error("이미 검토가 시작된 라운드는 삭제할 수 없습니다.");
  }

  await prisma.feedbackReview.delete({
    where: {
      id: reviewId,
    },
  });

  return {
    feedbackId: review.feedbackId,
  };
}

export async function updateFeedbackReviewScopeDocument({
  reviewId,
  scopeDocumentPath,
  userId,
}: {
  reviewId: string;
  scopeDocumentPath: string;
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canApproveReviewResult");
  const review = await prisma.feedbackReview.findUnique({
    where: {
      id: reviewId,
    },
    select: {
      feedback: {
        select: {
          status: true,
        },
      },
    },
  });
  assertFeedbackReviewEditable(review);

  const document = await tryReadScopeDocument(scopeDocumentPath);

  return prisma.feedbackReview.update({
    where: {
      id: reviewId,
    },
    data: {
      scopeDocumentCommitHash: document.commitHash,
      scopeDocumentContentHash: document.contentHash,
      scopeDocumentPath: document.path,
      scopeDocumentResolvedBy: FeedbackReviewScopeDocumentSource.USER,
      status: document.readable ? FeedbackReviewStatus.REQUESTED : FeedbackReviewStatus.NEEDS_SCOPE_DOCUMENT,
      summary: document.readable
        ? "기준 기획 문서가 지정되었습니다. 실제 자동 검토와 코딩 수정은 CLI 작업에서 진행됩니다."
        : "기준 기획 문서 경로는 지정됐지만 파일을 읽을 수 없습니다. 문서 경로와 배포 환경의 docs 포함 여부를 확인해 주세요.",
    },
  });
}

export async function updateFeedbackReviewApproval({
  approvalStatus,
  finalSummary,
  rejectedReason,
  reviewId,
  userId,
}: {
  approvalStatus: FeedbackReviewApprovalStatus;
  finalSummary?: string | null;
  rejectedReason?: string | null;
  reviewId: string;
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canApproveReviewResult");
  const now = new Date();
  const review = await prisma.feedbackReview.findUnique({
    where: {
      id: reviewId,
    },
    select: {
      feedback: {
        select: {
          status: true,
        },
      },
    },
  });
  assertFeedbackReviewEditable(review);

  return prisma.feedbackReview.update({
    where: {
      id: reviewId,
    },
    data:
      approvalStatus === FeedbackReviewApprovalStatus.APPROVED
        ? {
            approvalStatus,
            approvedAt: now,
            approvedByUserId: userId,
            finalSummary: finalSummary?.trim() || null,
            rejectedAt: null,
            rejectedByUserId: null,
            rejectedReason: null,
          }
        : {
            approvalStatus,
            approvedAt: null,
            approvedByUserId: null,
            rejectedAt: now,
            rejectedByUserId: userId,
            rejectedReason: rejectedReason?.trim() || null,
          },
  });
}

export async function completeFeedbackReviewStage({
  completionIntent,
  reviewId,
  userId,
}: {
  completionIntent: "NO_CHANGE" | "PROGRESS" | "PROGRESS_DONE";
  reviewId: string;
  userId: string;
}) {
  await requireFeedbackReviewPermission(userId, "canApproveReviewResult");
  const now = new Date();

  const review = await prisma.feedbackReview.findUnique({
    where: {
      id: reviewId,
    },
    select: {
      feedback: {
        select: {
          status: true,
        },
      },
    },
  });
  assertFeedbackReviewEditable(review);

  return prisma.$transaction(async (tx) => {
    const updatedReview = await tx.feedbackReview.update({
      where: {
        id: reviewId,
      },
      data: {
        finalSummaryDraft: completionIntent === "NO_CHANGE" ? FEEDBACK_REVIEW_NO_CHANGE_MARKER : null,
        progressCompletedAt: completionIntent === "PROGRESS_DONE" ? now : null,
        status: completionIntent === "PROGRESS_DONE" ? FeedbackReviewStatus.CODE_UPDATED : FeedbackReviewStatus.REVIEWED,
      },
      select: {
        feedbackId: true,
      },
    });

    await createFeedbackReviewEntry(tx, {
      authorId: userId,
      authorKind: "USER",
      content: getFeedbackReviewStageTransitionContent(completionIntent),
      metadata: {
        completionIntent,
      },
      reviewId,
      stage: completionIntent === "PROGRESS_DONE" ? "PROGRESS_TEST" : "REVIEW",
      type: "STAGE_TRANSITION",
    });

    return updatedReview;
  });
}

function getFeedbackReviewStageTransitionContent(
  completionIntent: "NO_CHANGE" | "PROGRESS" | "PROGRESS_DONE",
) {
  if (completionIntent === "NO_CHANGE") {
    return "수정 불필요로 검토 완료";
  }

  if (completionIntent === "PROGRESS") {
    return "검토 완료 및 진행/테스트로 이동";
  }

  return "진행/테스트 완료 및 반영 단계로 이동";
}

export async function acquireFeedbackReviewLock({
  lockOwner,
  reviewId,
  ttlMs = 30 * 60 * 1000,
}: {
  lockOwner: string;
  reviewId: string;
  ttlMs?: number;
}) {
  const now = new Date();
  const lockExpiresAt = new Date(now.getTime() + ttlMs);
  const result = await prisma.feedbackReview.updateMany({
    where: {
      id: reviewId,
      OR: [
        {
          lockExpiresAt: null,
        },
        {
          lockExpiresAt: {
            lt: now,
          },
        },
      ],
    },
    data: {
      lockExpiresAt,
      lockedAt: now,
      lockOwner,
    },
  });

  return result.count === 1;
}

export async function releaseFeedbackReviewLock({
  lockOwner,
  reviewId,
}: {
  lockOwner: string;
  reviewId: string;
}) {
  await prisma.feedbackReview.updateMany({
    where: {
      id: reviewId,
      lockOwner,
    },
    data: {
      lockExpiresAt: null,
      lockedAt: null,
      lockOwner: null,
    },
  });
}

export async function listFeedbackReviewsReadyForAutoReview({ take = 10 }: { take?: number } = {}) {
  const now = new Date();

  return prisma.feedbackReview.findMany({
    where: {
      status: FeedbackReviewStatus.REQUESTED,
      scopeDocumentPath: {
        not: null,
      },
      OR: [
        {
          lockExpiresAt: null,
        },
        {
          lockExpiresAt: {
            lt: now,
          },
        },
      ],
    },
    orderBy: {
      createdAt: "asc",
    },
    take,
  });
}

export async function listFeedbackReviewsNeedingScopeDocument({ take = 10 }: { take?: number } = {}) {
  return prisma.feedbackReview.findMany({
    where: {
      status: FeedbackReviewStatus.NEEDS_SCOPE_DOCUMENT,
    },
    orderBy: {
      updatedAt: "asc",
    },
    take,
  });
}

type ScopeCandidate = {
  path: string;
  reason: string;
  score: number;
};

export type FeedbackReviewScopeDocumentOption = {
  fileName: string;
  path: string;
  title: string;
};

export async function listFeedbackReviewScopeDocuments(): Promise<FeedbackReviewScopeDocumentOption[]> {
  const rootDir = path.join(process.cwd(), "..");
  const docsDir = path.join(rootDir, "docs");
  const files = await listMarkdownFiles(docsDir);
  const documents = await Promise.all(
    files.map(async (file) => {
      const content = await readFile(file, "utf8");
      const relativePath = path.relative(rootDir, file);

      return {
        fileName: path.basename(file),
        path: relativePath,
        title: extractMarkdownTitle(content) ?? path.basename(file, ".md"),
      };
    }),
  );

  return documents.sort((a, b) => a.path.localeCompare(b.path));
}

export async function resolveFeedbackReviewScopeDocument({
  description,
  locationDescription,
  title,
}: {
  description?: string | null;
  locationDescription?: string | null;
  title?: string | null;
}) {
  const candidates = await findScopeDocumentCandidates({
    description,
    locationDescription,
    title,
  });
  const [first, second] = candidates;

  if (first && first.score >= 2 && (!second || first.score >= second.score + 2)) {
    const document = await tryReadScopeDocument(first.path);

    if (!document.readable) {
      return {
        candidates,
        path: null,
        source: null,
        status: FeedbackReviewStatus.NEEDS_SCOPE_DOCUMENT,
      };
    }

    return {
      ...document,
      candidates,
      source: FeedbackReviewScopeDocumentSource.AUTO,
      status: FeedbackReviewStatus.REQUESTED,
    };
  }

  return {
    candidates,
    path: null,
    source: null,
    status: FeedbackReviewStatus.NEEDS_SCOPE_DOCUMENT,
  };
}

export async function prepareFeedbackReviewScope(reviewId: string) {
  const review = await prisma.feedbackReview.findUnique({
    where: {
      id: reviewId,
    },
    include: {
      feedback: {
        select: {
          description: true,
          locationDescription: true,
          title: true,
        },
      },
    },
  });

  if (!review) {
    throw new Error("검토 라운드를 찾을 수 없습니다.");
  }

  if (review.scopeDocumentPath) {
    return review;
  }

  const resolved = await resolveFeedbackReviewScopeDocument(review.feedback);

  if (!resolved.path) {
    return prisma.feedbackReview.update({
      where: {
        id: reviewId,
      },
      data: {
        scopeDocumentCandidates: resolved.candidates as unknown as Prisma.InputJsonValue,
        requirementFindings: "기준 기획 문서를 하나로 특정하지 못해 자동 검토를 진행하지 않았습니다. 후보 기획 문서를 확인한 뒤 기준 문서를 직접 지정해 주세요.",
        status: FeedbackReviewStatus.NEEDS_SCOPE_DOCUMENT,
      },
    });
  }

  return prisma.feedbackReview.update({
    where: {
      id: reviewId,
    },
    data: {
      scopeDocumentCandidates: resolved.candidates as unknown as Prisma.InputJsonValue,
      scopeDocumentCommitHash: resolved.commitHash,
      scopeDocumentContentHash: resolved.contentHash,
      scopeDocumentPath: resolved.path,
      scopeDocumentResolvedBy: FeedbackReviewScopeDocumentSource.AUTO,
      requirementFindings: "관련 기획 문서를 자동으로 특정했습니다. 예약 또는 수동 CLI 실행 시 검토가 진행됩니다.",
      status: FeedbackReviewStatus.REQUESTED,
    },
  });
}

function createFeedbackReviewRequestSummary(feedback: {
  description: string;
  expectedBehavior?: string | null;
  locationDescription?: string | null;
  title: string;
}, reviewInstruction?: string | null) {
  const parts = [
    "검토 요청 내용",
    `제목: ${feedback.title}`,
    feedback.locationDescription ? `오류/요청 위치: ${feedback.locationDescription}` : null,
    `내용: ${feedback.description}`,
    feedback.expectedBehavior ? `기대 동작: ${feedback.expectedBehavior}` : null,
    reviewInstruction?.trim() ? `검토 지시: ${reviewInstruction.trim()}` : null,
  ];

  return parts.filter(Boolean).join("\n\n");
}

async function findScopeDocumentCandidates({
  description,
  locationDescription,
  title,
}: {
  description?: string | null;
  locationDescription?: string | null;
  title?: string | null;
}): Promise<ScopeCandidate[]> {
  const docsDir = path.join(process.cwd(), "..", "docs");
  const files = await listMarkdownFiles(docsDir);
  const tokens = tokenize([locationDescription, title, description].filter(Boolean).join(" "));
  const candidates: ScopeCandidate[] = [];

  for (const file of files) {
    const content = await readFile(file, "utf8");
    const relativePath = path.relative(path.join(process.cwd(), ".."), file);
    const searchable = `${relativePath}\n${content}`.toLowerCase();
    const matchedTokens = tokens.filter((token) => searchable.includes(token));

    if (matchedTokens.length === 0) {
      continue;
    }

    candidates.push({
      path: relativePath,
      reason: `일치 키워드: ${matchedTokens.slice(0, 5).join(", ")}`,
      score: matchedTokens.length,
    });
  }

  return candidates.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
}

async function listMarkdownFiles(dir: string): Promise<string[]> {
  let entries;

  try {
    entries = await readdir(dir, {
      withFileTypes: true,
    });
  } catch {
    return [];
  }

  const files = await Promise.all(
    entries.map((entry) => {
      const entryPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        return listMarkdownFiles(entryPath);
      }

      return entry.name.endsWith(".md") ? [entryPath] : [];
    }),
  );

  return files.flat();
}

async function tryReadScopeDocument(scopeDocumentPath: string) {
  const rootDir = path.join(process.cwd(), "..");
  const normalized = scopeDocumentPath.replace(/^\/+/, "");
  const fullPath = path.resolve(rootDir, normalized);
  const docsDir = path.resolve(rootDir, "docs");

  if (!fullPath.startsWith(docsDir)) {
    throw new Error("검토 기준 문서는 docs/ 아래 문서만 지정할 수 있습니다.");
  }

  try {
    const content = await readFile(fullPath, "utf8");

    return {
      commitHash: null,
      contentHash: createHash("sha256").update(content).digest("hex"),
      path: path.relative(rootDir, fullPath),
      readable: true,
    };
  } catch {
    return {
      commitHash: null,
      contentHash: null,
      path: path.relative(rootDir, fullPath),
      readable: false,
    };
  }
}

function tokenize(source: string) {
  return Array.from(
    new Set(
      source
        .toLowerCase()
        .split(/[^0-9a-z가-힣_/.-]+/i)
        .map((token) => token.trim())
        .filter((token) => token.length >= 2),
    ),
  );
}

function extractMarkdownTitle(content: string) {
  const heading = content.match(/^#\s+(.+)$/m);
  return heading?.[1]?.trim() || null;
}

CREATE TYPE "FeedbackReviewStatus" AS ENUM ('REQUESTED', 'NEEDS_SCOPE_DOCUMENT', 'RUNNING', 'REVIEWED', 'CODE_UPDATED', 'FAILED', 'BRANCH_DELETE_REQUIRED');
CREATE TYPE "FeedbackReviewApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "FeedbackReviewScopeDocumentSource" AS ENUM ('USER', 'AUTO');

CREATE TABLE "FeedbackReview" (
  "id" TEXT NOT NULL,
  "feedbackId" TEXT NOT NULL,
  "round" INTEGER NOT NULL,
  "status" "FeedbackReviewStatus" NOT NULL DEFAULT 'REQUESTED',
  "scopeDocumentPath" TEXT,
  "scopeDocumentCommitHash" TEXT,
  "scopeDocumentContentHash" TEXT,
  "scopeDocumentResolvedBy" "FeedbackReviewScopeDocumentSource",
  "scopeDocumentCandidates" JSONB,
  "lockOwner" TEXT,
  "lockedAt" TIMESTAMP(3),
  "lockExpiresAt" TIMESTAMP(3),
  "summary" TEXT,
  "requirementFindings" TEXT,
  "proposedFix" TEXT,
  "changedFiles" JSONB,
  "branchName" TEXT,
  "commitHash" TEXT,
  "squashMergeCommitHash" TEXT,
  "testResult" TEXT,
  "finalSummary" TEXT,
  "finalSummaryDraft" TEXT,
  "approvalStatus" "FeedbackReviewApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "approvedByUserId" TEXT,
  "approvedAt" TIMESTAMP(3),
  "rejectedByUserId" TEXT,
  "rejectedAt" TIMESTAMP(3),
  "rejectedReason" TEXT,
  "mergedAt" TIMESTAMP(3),
  "deletedBranchAt" TIMESTAMP(3),
  "createdByUserId" TEXT,
  "createdByKind" TEXT NOT NULL DEFAULT 'USER',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "FeedbackReview_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeedbackReviewComment" (
  "id" TEXT NOT NULL,
  "reviewId" TEXT NOT NULL,
  "authorId" TEXT,
  "content" TEXT NOT NULL,
  "requestRerun" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "FeedbackReviewComment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeedbackReviewerPermission" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "canViewReview" BOOLEAN NOT NULL DEFAULT false,
  "canRequestReview" BOOLEAN NOT NULL DEFAULT false,
  "canCommentReview" BOOLEAN NOT NULL DEFAULT false,
  "canApproveReviewResult" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "FeedbackReviewerPermission_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FeedbackReview_feedbackId_round_key" ON "FeedbackReview"("feedbackId", "round");
CREATE INDEX "FeedbackReview_feedbackId_createdAt_idx" ON "FeedbackReview"("feedbackId", "createdAt");
CREATE INDEX "FeedbackReview_status_createdAt_idx" ON "FeedbackReview"("status", "createdAt");
CREATE INDEX "FeedbackReview_approvalStatus_createdAt_idx" ON "FeedbackReview"("approvalStatus", "createdAt");
CREATE INDEX "FeedbackReview_lockExpiresAt_idx" ON "FeedbackReview"("lockExpiresAt");
CREATE INDEX "FeedbackReviewComment_reviewId_createdAt_idx" ON "FeedbackReviewComment"("reviewId", "createdAt");
CREATE INDEX "FeedbackReviewComment_authorId_idx" ON "FeedbackReviewComment"("authorId");
CREATE UNIQUE INDEX "FeedbackReviewerPermission_userId_key" ON "FeedbackReviewerPermission"("userId");

ALTER TABLE "FeedbackReview" ADD CONSTRAINT "FeedbackReview_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeedbackReview" ADD CONSTRAINT "FeedbackReview_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FeedbackReview" ADD CONSTRAINT "FeedbackReview_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FeedbackReview" ADD CONSTRAINT "FeedbackReview_rejectedByUserId_fkey" FOREIGN KEY ("rejectedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FeedbackReviewComment" ADD CONSTRAINT "FeedbackReviewComment_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "FeedbackReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeedbackReviewComment" ADD CONSTRAINT "FeedbackReviewComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FeedbackReviewerPermission" ADD CONSTRAINT "FeedbackReviewerPermission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

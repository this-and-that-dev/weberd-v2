ALTER TABLE "FeedbackReview" ADD COLUMN "responseAuthorKind" TEXT NOT NULL DEFAULT 'AI';
ALTER TABLE "FeedbackReview" ADD COLUMN "responseAuthorProvider" TEXT;
ALTER TABLE "FeedbackReview" ADD COLUMN "responseAuthorModel" TEXT;
ALTER TABLE "FeedbackReview" ADD COLUMN "responseAuthorNameSnapshot" TEXT;

ALTER TABLE "FeedbackReviewComment" ADD COLUMN "authorKind" TEXT NOT NULL DEFAULT 'USER';
ALTER TABLE "FeedbackReviewComment" ADD COLUMN "authorNameSnapshot" TEXT;
ALTER TABLE "FeedbackReviewComment" ADD COLUMN "stage" TEXT NOT NULL DEFAULT 'REVIEW';

CREATE INDEX "FeedbackReviewComment_reviewId_stage_createdAt_idx" ON "FeedbackReviewComment"("reviewId", "stage", "createdAt");

CREATE TABLE "FeedbackReviewEntry" (
  "id" TEXT NOT NULL,
  "reviewId" TEXT NOT NULL,
  "stage" TEXT NOT NULL DEFAULT 'REVIEW',
  "type" TEXT NOT NULL,
  "authorId" TEXT,
  "authorKind" TEXT NOT NULL DEFAULT 'USER',
  "authorNameSnapshot" TEXT,
  "content" TEXT NOT NULL,
  "metadata" JSONB,
  "deletedAt" TIMESTAMP(3),
  "deletedByUserId" TEXT,
  "deleteReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "FeedbackReviewEntry_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "FeedbackReviewEntry" ADD CONSTRAINT "FeedbackReviewEntry_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "FeedbackReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "FeedbackReviewEntry_reviewId_createdAt_idx" ON "FeedbackReviewEntry"("reviewId", "createdAt");
CREATE INDEX "FeedbackReviewEntry_reviewId_stage_createdAt_idx" ON "FeedbackReviewEntry"("reviewId", "stage", "createdAt");
CREATE INDEX "FeedbackReviewEntry_reviewId_type_createdAt_idx" ON "FeedbackReviewEntry"("reviewId", "type", "createdAt");
CREATE INDEX "FeedbackReviewEntry_authorId_idx" ON "FeedbackReviewEntry"("authorId");
CREATE INDEX "FeedbackReviewEntry_deletedAt_idx" ON "FeedbackReviewEntry"("deletedAt");

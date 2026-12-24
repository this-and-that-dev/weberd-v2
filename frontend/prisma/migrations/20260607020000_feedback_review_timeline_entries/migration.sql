ALTER TABLE "FeedbackReviewComment" ADD COLUMN IF NOT EXISTS "stage" TEXT NOT NULL DEFAULT 'REVIEW';

CREATE INDEX IF NOT EXISTS "FeedbackReviewComment_reviewId_stage_createdAt_idx" ON "FeedbackReviewComment"("reviewId", "stage", "createdAt");

CREATE TABLE IF NOT EXISTS "FeedbackReviewEntry" (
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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'FeedbackReviewEntry_reviewId_fkey'
  ) THEN
    ALTER TABLE "FeedbackReviewEntry"
      ADD CONSTRAINT "FeedbackReviewEntry_reviewId_fkey"
      FOREIGN KEY ("reviewId") REFERENCES "FeedbackReview"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "FeedbackReviewEntry_reviewId_createdAt_idx" ON "FeedbackReviewEntry"("reviewId", "createdAt");
CREATE INDEX IF NOT EXISTS "FeedbackReviewEntry_reviewId_stage_createdAt_idx" ON "FeedbackReviewEntry"("reviewId", "stage", "createdAt");
CREATE INDEX IF NOT EXISTS "FeedbackReviewEntry_reviewId_type_createdAt_idx" ON "FeedbackReviewEntry"("reviewId", "type", "createdAt");
CREATE INDEX IF NOT EXISTS "FeedbackReviewEntry_authorId_idx" ON "FeedbackReviewEntry"("authorId");
CREATE INDEX IF NOT EXISTS "FeedbackReviewEntry_deletedAt_idx" ON "FeedbackReviewEntry"("deletedAt");

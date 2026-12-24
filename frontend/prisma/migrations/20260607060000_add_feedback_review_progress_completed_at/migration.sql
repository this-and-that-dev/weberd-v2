ALTER TABLE "FeedbackReview"
ADD COLUMN IF NOT EXISTS "progressCompletedAt" TIMESTAMP(3);

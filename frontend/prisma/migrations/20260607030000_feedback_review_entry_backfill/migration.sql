INSERT INTO "FeedbackReviewEntry" (
  "id",
  "reviewId",
  "stage",
  "type",
  "authorId",
  "authorKind",
  "authorNameSnapshot",
  "content",
  "metadata",
  "createdAt",
  "updatedAt"
)
SELECT
  'backfill-comment-' || comment."id",
  comment."reviewId",
  COALESCE(NULLIF(comment."stage", ''), 'REVIEW'),
  'USER_FEEDBACK',
  comment."authorId",
  COALESCE(NULLIF(comment."authorKind", ''), 'USER'),
  comment."authorNameSnapshot",
  comment."content",
  jsonb_build_object(
    'backfilled', true,
    'requestRerun', comment."requestRerun",
    'sourceCommentId', comment."id"
  ),
  comment."createdAt",
  comment."createdAt"
FROM "FeedbackReviewComment" comment
WHERE NOT EXISTS (
  SELECT 1
  FROM "FeedbackReviewEntry" entry
  WHERE entry."reviewId" = comment."reviewId"
    AND entry."metadata" ->> 'sourceCommentId' = comment."id"
)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "FeedbackReviewEntry" (
  "id",
  "reviewId",
  "stage",
  "type",
  "authorId",
  "authorKind",
  "authorNameSnapshot",
  "content",
  "metadata",
  "createdAt",
  "updatedAt"
)
SELECT
  'backfill-review-ai-' || review."id" || '-review',
  review."id",
  'REVIEW',
  'AI_RESPONSE',
  NULL,
  COALESCE(NULLIF(review."responseAuthorKind", ''), 'AI'),
  review."responseAuthorNameSnapshot",
  COALESCE(
    NULLIF(BTRIM(review."proposedFix"), ''),
    NULLIF(BTRIM(review."requirementFindings"), ''),
    NULLIF(BTRIM(review."summary"), '')
  ),
  jsonb_build_object(
    'backfilled', true,
    'responseAuthorModel', review."responseAuthorModel",
    'responseAuthorNameSnapshot', review."responseAuthorNameSnapshot",
    'responseAuthorProvider', review."responseAuthorProvider",
    'sourceReviewAiStage', 'REVIEW',
    'sourceReviewId', review."id"
  ),
  review."createdAt",
  review."updatedAt"
FROM "FeedbackReview" review
WHERE COALESCE(
    NULLIF(BTRIM(review."proposedFix"), ''),
    NULLIF(BTRIM(review."requirementFindings"), ''),
    NULLIF(BTRIM(review."summary"), '')
  ) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "FeedbackReviewEntry" entry
    WHERE entry."reviewId" = review."id"
      AND entry."type" = 'AI_RESPONSE'
      AND entry."stage" = 'REVIEW'
      AND entry."metadata" ->> 'sourceReviewAiStage' = 'REVIEW'
  )
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "FeedbackReviewEntry" (
  "id",
  "reviewId",
  "stage",
  "type",
  "authorId",
  "authorKind",
  "authorNameSnapshot",
  "content",
  "metadata",
  "createdAt",
  "updatedAt"
)
SELECT
  'backfill-review-ai-' || review."id" || '-progress',
  review."id",
  'PROGRESS_TEST',
  'AI_RESPONSE',
  NULL,
  COALESCE(NULLIF(review."responseAuthorKind", ''), 'AI'),
  review."responseAuthorNameSnapshot",
  NULLIF(BTRIM(review."proposedFix"), ''),
  jsonb_build_object(
    'backfilled', true,
    'responseAuthorModel', review."responseAuthorModel",
    'responseAuthorNameSnapshot', review."responseAuthorNameSnapshot",
    'responseAuthorProvider', review."responseAuthorProvider",
    'sourceReviewAiStage', 'PROGRESS_TEST',
    'sourceReviewId', review."id"
  ),
  review."updatedAt",
  review."updatedAt"
FROM "FeedbackReview" review
WHERE NULLIF(BTRIM(review."proposedFix"), '') IS NOT NULL
  AND (
    review."status" IN ('CODE_UPDATED', 'FAILED', 'BRANCH_DELETE_REQUIRED')
    OR review."approvalStatus" <> 'PENDING'
    OR review."branchName" IS NOT NULL
    OR review."changedFiles" IS NOT NULL
    OR NULLIF(BTRIM(review."testResult"), '') IS NOT NULL
  )
  AND NOT EXISTS (
    SELECT 1
    FROM "FeedbackReviewEntry" entry
    WHERE entry."reviewId" = review."id"
      AND entry."type" = 'AI_RESPONSE'
      AND entry."stage" = 'PROGRESS_TEST'
      AND entry."metadata" ->> 'sourceReviewAiStage' = 'PROGRESS_TEST'
  )
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "FeedbackReviewEntry" (
  "id",
  "reviewId",
  "stage",
  "type",
  "authorId",
  "authorKind",
  "authorNameSnapshot",
  "content",
  "metadata",
  "createdAt",
  "updatedAt"
)
SELECT
  'backfill-test-result-' || review."id",
  review."id",
  'PROGRESS_TEST',
  'TEST_RESULT',
  NULL,
  'SYSTEM',
  NULL,
  NULLIF(BTRIM(review."testResult"), ''),
  jsonb_build_object(
    'backfilled', true,
    'sourceReviewId', review."id",
    'sourceReviewField', 'testResult'
  ),
  review."updatedAt",
  review."updatedAt"
FROM "FeedbackReview" review
WHERE NULLIF(BTRIM(review."testResult"), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "FeedbackReviewEntry" entry
    WHERE entry."reviewId" = review."id"
      AND entry."type" = 'TEST_RESULT'
      AND entry."metadata" ->> 'sourceReviewField' = 'testResult'
  )
ON CONFLICT ("id") DO NOTHING;

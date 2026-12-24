DELETE FROM "FeedbackReviewEntry"
WHERE "type" = 'TEST_RESULT'
  AND "metadata" ->> 'backfilled' = 'true'
  AND "metadata" ->> 'sourceReviewField' = 'testResult';

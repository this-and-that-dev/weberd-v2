ALTER TABLE "Feedback" ADD COLUMN "tableId" TEXT;

CREATE INDEX "Feedback_tableId_idx" ON "Feedback"("tableId");

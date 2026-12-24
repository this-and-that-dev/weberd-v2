CREATE TYPE "FeedbackType" AS ENUM ('BUG', 'FEATURE_REQUEST', 'OTHER');
CREATE TYPE "FeedbackStatus" AS ENUM ('NEW', 'REVIEWING', 'RESOLVED', 'ON_HOLD');
CREATE TYPE "FeedbackSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "FeedbackAttachmentKind" AS ENUM ('IMAGE');

CREATE TABLE "Feedback" (
  "id" TEXT NOT NULL,
  "type" "FeedbackType" NOT NULL,
  "status" "FeedbackStatus" NOT NULL DEFAULT 'NEW',
  "severity" "FeedbackSeverity" NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "locationDescription" TEXT,
  "reproductionSteps" TEXT,
  "expectedBehavior" TEXT,
  "needsResponse" BOOLEAN NOT NULL DEFAULT false,
  "currentUrl" TEXT,
  "routeLabel" TEXT,
  "projectId" TEXT,
  "folderId" TEXT,
  "diagramId" TEXT,
  "authorId" TEXT,
  "authorNameSnapshot" TEXT NOT NULL,
  "userAgent" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FeedbackAttachment" (
  "id" TEXT NOT NULL,
  "feedbackId" TEXT NOT NULL,
  "originalFileName" TEXT NOT NULL,
  "storedFileName" TEXT NOT NULL,
  "storagePath" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "fileKind" "FeedbackAttachmentKind" NOT NULL DEFAULT 'IMAGE',
  "deletedAt" TIMESTAMP(3),
  "deleteReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "FeedbackAttachment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Feedback_status_createdAt_idx" ON "Feedback"("status", "createdAt");
CREATE INDEX "Feedback_type_createdAt_idx" ON "Feedback"("type", "createdAt");
CREATE INDEX "Feedback_severity_createdAt_idx" ON "Feedback"("severity", "createdAt");
CREATE INDEX "Feedback_authorId_idx" ON "Feedback"("authorId");
CREATE INDEX "Feedback_projectId_idx" ON "Feedback"("projectId");
CREATE INDEX "FeedbackAttachment_feedbackId_idx" ON "FeedbackAttachment"("feedbackId");
CREATE INDEX "FeedbackAttachment_deletedAt_idx" ON "FeedbackAttachment"("deletedAt");

ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FeedbackAttachment" ADD CONSTRAINT "FeedbackAttachment_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

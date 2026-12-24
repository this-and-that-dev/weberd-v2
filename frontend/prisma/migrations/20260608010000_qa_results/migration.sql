-- CreateEnum
CREATE TYPE "QaRunSource" AS ENUM ('CODEX_COMMAND', 'QA_CLI', 'MANUAL_IMPORT');

-- CreateEnum
CREATE TYPE "QaRunStatus" AS ENUM ('RUNNING', 'COMPLETED', 'ERROR');

-- CreateEnum
CREATE TYPE "QaFinalDecision" AS ENUM ('PASS', 'CONDITIONAL_PASS', 'FAIL', 'NEEDS_SCOPE_DOCUMENT');

-- CreateEnum
CREATE TYPE "QaIssueSeverity" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "QaArtifactType" AS ENUM ('SCREENSHOT', 'TRACE', 'CONSOLE_LOG', 'NETWORK_LOG');

-- CreateEnum
CREATE TYPE "QaArtifactCaptureScope" AS ENUM ('PARTIAL', 'FULL', 'LOG_ONLY');

-- CreateTable
CREATE TABLE "QaRun" (
    "id" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "scopeDocumentPath" TEXT,
    "scopeDocumentCommitHash" TEXT,
    "scopeDocumentContentHash" TEXT,
    "source" "QaRunSource" NOT NULL,
    "sourceRef" TEXT,
    "status" "QaRunStatus" NOT NULL DEFAULT 'COMPLETED',
    "totalCount" INTEGER NOT NULL,
    "passedCount" INTEGER NOT NULL,
    "failedCount" INTEGER NOT NULL,
    "issueCount" INTEGER NOT NULL,
    "skippedCount" INTEGER NOT NULL,
    "finalDecision" "QaFinalDecision" NOT NULL,
    "unitTestCandidates" JSONB,
    "summary" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QaRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QaIssue" (
    "id" TEXT NOT NULL,
    "qaRunId" TEXT NOT NULL,
    "severity" "QaIssueSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "testIdentifier" TEXT,
    "targetArea" TEXT,
    "reproductionSteps" TEXT,
    "expectedResult" TEXT,
    "actualResult" TEXT,
    "consoleErrorSummary" TEXT,
    "networkErrorSummary" TEXT,
    "needsUnitTest" BOOLEAN NOT NULL DEFAULT false,
    "isIntegrationTestCandidate" BOOLEAN NOT NULL DEFAULT false,
    "isE2eTestCandidate" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QaIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QaArtifact" (
    "id" TEXT NOT NULL,
    "qaRunId" TEXT NOT NULL,
    "qaIssueId" TEXT,
    "type" "QaArtifactType" NOT NULL,
    "title" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "metadata" JSONB,
    "captureScope" "QaArtifactCaptureScope" NOT NULL DEFAULT 'PARTIAL',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deleteReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QaArtifact_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QaRun_createdAt_idx" ON "QaRun"("createdAt");

-- CreateIndex
CREATE INDEX "QaRun_finalDecision_createdAt_idx" ON "QaRun"("finalDecision", "createdAt");

-- CreateIndex
CREATE INDEX "QaRun_source_createdAt_idx" ON "QaRun"("source", "createdAt");

-- CreateIndex
CREATE INDEX "QaIssue_qaRunId_severity_createdAt_idx" ON "QaIssue"("qaRunId", "severity", "createdAt");

-- CreateIndex
CREATE INDEX "QaArtifact_qaRunId_createdAt_idx" ON "QaArtifact"("qaRunId", "createdAt");

-- CreateIndex
CREATE INDEX "QaArtifact_qaIssueId_createdAt_idx" ON "QaArtifact"("qaIssueId", "createdAt");

-- CreateIndex
CREATE INDEX "QaArtifact_expiresAt_deletedAt_idx" ON "QaArtifact"("expiresAt", "deletedAt");

-- AddForeignKey
ALTER TABLE "QaIssue" ADD CONSTRAINT "QaIssue_qaRunId_fkey" FOREIGN KEY ("qaRunId") REFERENCES "QaRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QaArtifact" ADD CONSTRAINT "QaArtifact_qaRunId_fkey" FOREIGN KEY ("qaRunId") REFERENCES "QaRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QaArtifact" ADD CONSTRAINT "QaArtifact_qaIssueId_fkey" FOREIGN KEY ("qaIssueId") REFERENCES "QaIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

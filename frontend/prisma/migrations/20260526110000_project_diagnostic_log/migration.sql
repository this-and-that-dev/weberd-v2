-- Store privacy-safe operational diagnostics for MVP troubleshooting.
CREATE TABLE "ProjectDiagnosticLog" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "actorId" TEXT,
    "folderId" TEXT,
    "diagramId" TEXT,
    "level" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "targetType" TEXT,
    "targetId" TEXT,
    "errorCode" TEXT,
    "message" TEXT NOT NULL,
    "urlPath" TEXT,
    "userAgent" TEXT,
    "repeatCount" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectDiagnosticLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProjectDiagnosticLog_projectId_createdAt_idx" ON "ProjectDiagnosticLog"("projectId", "createdAt");
CREATE INDEX "ProjectDiagnosticLog_projectId_category_operation_idx" ON "ProjectDiagnosticLog"("projectId", "category", "operation");
CREATE INDEX "ProjectDiagnosticLog_projectId_actorId_idx" ON "ProjectDiagnosticLog"("projectId", "actorId");
CREATE INDEX "ProjectDiagnosticLog_projectId_folderId_createdAt_idx" ON "ProjectDiagnosticLog"("projectId", "folderId", "createdAt");

ALTER TABLE "ProjectDiagnosticLog" ADD CONSTRAINT "ProjectDiagnosticLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectDiagnosticLog" ADD CONSTRAINT "ProjectDiagnosticLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

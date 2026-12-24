CREATE TYPE "ProjectChangeTargetType" AS ENUM (
  'PROJECT',
  'FOLDER',
  'DIAGRAM',
  'TABLE',
  'COLUMN',
  'RELATIONSHIP',
  'CONSTRAINT'
);

CREATE TYPE "ProjectChangeActionType" AS ENUM (
  'CREATE',
  'UPDATE',
  'DELETE',
  'REORDER'
);

CREATE TABLE "ProjectChangeLog" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "actorId" TEXT,
  "targetType" "ProjectChangeTargetType" NOT NULL,
  "targetId" TEXT,
  "targetName" TEXT NOT NULL,
  "actionType" "ProjectChangeActionType" NOT NULL,
  "summary" TEXT NOT NULL,
  "before" JSONB,
  "after" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ProjectChangeLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProjectChangeLog_projectId_createdAt_idx" ON "ProjectChangeLog"("projectId", "createdAt");
CREATE INDEX "ProjectChangeLog_projectId_actorId_idx" ON "ProjectChangeLog"("projectId", "actorId");
CREATE INDEX "ProjectChangeLog_projectId_targetType_idx" ON "ProjectChangeLog"("projectId", "targetType");
CREATE INDEX "ProjectChangeLog_projectId_actionType_idx" ON "ProjectChangeLog"("projectId", "actionType");

ALTER TABLE "ProjectChangeLog" ADD CONSTRAINT "ProjectChangeLog_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProjectChangeLog" ADD CONSTRAINT "ProjectChangeLog_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

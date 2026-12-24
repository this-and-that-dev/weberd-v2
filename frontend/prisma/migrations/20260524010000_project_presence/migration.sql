-- CreateTable
CREATE TABLE "ProjectPresence" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT,
    "anonymousViewerId" TEXT,
    "anonymousLabel" TEXT,
    "folderId" TEXT,
    "diagramId" TEXT,
    "route" TEXT NOT NULL,
    "viewLabel" TEXT NOT NULL,
    "editingTargetType" TEXT,
    "editingTargetId" TEXT,
    "editingTargetLabel" TEXT,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectPresence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectPresence_projectId_userId_key" ON "ProjectPresence"("projectId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectPresence_projectId_anonymousViewerId_key" ON "ProjectPresence"("projectId", "anonymousViewerId");

-- CreateIndex
CREATE INDEX "ProjectPresence_projectId_lastSeenAt_idx" ON "ProjectPresence"("projectId", "lastSeenAt");

-- CreateIndex
CREATE INDEX "ProjectPresence_projectId_folderId_lastSeenAt_idx" ON "ProjectPresence"("projectId", "folderId", "lastSeenAt");

-- CreateIndex
CREATE INDEX "ProjectPresence_projectId_diagramId_lastSeenAt_idx" ON "ProjectPresence"("projectId", "diagramId", "lastSeenAt");

-- CreateIndex
CREATE INDEX "ProjectPresence_userId_idx" ON "ProjectPresence"("userId");

-- AddForeignKey
ALTER TABLE "ProjectPresence" ADD CONSTRAINT "ProjectPresence_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPresence" ADD CONSTRAINT "ProjectPresence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

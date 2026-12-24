-- Add a lease token for server-side edit lock validation.
ALTER TABLE "ProjectPresence" ADD COLUMN "editLockToken" TEXT;
ALTER TABLE "ProjectPresence" ADD COLUMN "editLockExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "ProjectPresence_editLockToken_key" ON "ProjectPresence"("editLockToken");
CREATE INDEX "ProjectPresence_projectId_folderId_editLockExpiresAt_idx" ON "ProjectPresence"("projectId", "folderId", "editLockExpiresAt");

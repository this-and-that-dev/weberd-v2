-- Add folder normalized names and auditing columns for folder management.
ALTER TABLE "ErdFolder" ADD COLUMN "nameKey" TEXT;
ALTER TABLE "ErdFolder" ADD COLUMN "createdById" TEXT;
ALTER TABLE "ErdFolder" ADD COLUMN "updatedById" TEXT;

UPDATE "ErdFolder"
SET "nameKey" = lower(trim("name"))
WHERE "nameKey" IS NULL;

ALTER TABLE "ErdFolder" ALTER COLUMN "nameKey" SET NOT NULL;

ALTER TABLE "Diagram" ADD COLUMN "createdById" TEXT;
ALTER TABLE "Diagram" ADD COLUMN "updatedById" TEXT;

CREATE INDEX "ErdFolder_createdById_idx" ON "ErdFolder"("createdById");
CREATE INDEX "ErdFolder_updatedById_idx" ON "ErdFolder"("updatedById");
CREATE UNIQUE INDEX "ErdFolder_projectId_nameKey_key" ON "ErdFolder"("projectId", "nameKey");

CREATE INDEX "Diagram_createdById_idx" ON "Diagram"("createdById");
CREATE INDEX "Diagram_updatedById_idx" ON "Diagram"("updatedById");

ALTER TABLE "ErdFolder" ADD CONSTRAINT "ErdFolder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ErdFolder" ADD CONSTRAINT "ErdFolder_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Diagram" ADD CONSTRAINT "Diagram_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Diagram" ADD CONSTRAINT "Diagram_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

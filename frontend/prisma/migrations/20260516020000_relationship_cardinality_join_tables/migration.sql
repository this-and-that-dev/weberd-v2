CREATE TYPE "RelationshipType" AS ENUM ('MANY_TO_ONE', 'MANY_TO_MANY', 'ONE_TO_ONE');

ALTER TABLE "Relationship"
ADD COLUMN "relationshipType" "RelationshipType" NOT NULL DEFAULT 'MANY_TO_ONE',
ADD COLUMN "manyToManyGroupId" TEXT;

CREATE INDEX "Relationship_diagramId_manyToManyGroupId_idx" ON "Relationship"("diagramId", "manyToManyGroupId");

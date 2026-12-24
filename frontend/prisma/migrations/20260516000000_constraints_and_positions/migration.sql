CREATE TYPE "TableConstraintType" AS ENUM ('PRIMARY_KEY', 'UNIQUE', 'INDEX');
CREATE TYPE "ConstraintNameSource" AS ENUM ('AUTO', 'MANUAL');

ALTER TABLE "TableNode" ADD COLUMN "secondaryName" TEXT;

CREATE TABLE "ProjectConstraintNamingRule" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "type" "TableConstraintType" NOT NULL,
    "prefix" TEXT NOT NULL,
    "separator" TEXT NOT NULL DEFAULT '_',
    "nameSource" "ConstraintNameSource" NOT NULL DEFAULT 'AUTO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectConstraintNamingRule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TableConstraint" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "type" "TableConstraintType" NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "nameSource" "ConstraintNameSource" NOT NULL DEFAULT 'AUTO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TableConstraint_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TableConstraintColumn" (
    "id" TEXT NOT NULL,
    "constraintId" TEXT NOT NULL,
    "columnId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TableConstraintColumn_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProjectConstraintNamingRule_projectId_type_key" ON "ProjectConstraintNamingRule"("projectId", "type");
CREATE INDEX "ProjectConstraintNamingRule_projectId_idx" ON "ProjectConstraintNamingRule"("projectId");
CREATE UNIQUE INDEX "TableConstraint_tableId_nameKey_key" ON "TableConstraint"("tableId", "nameKey");
CREATE INDEX "TableConstraint_projectId_idx" ON "TableConstraint"("projectId");
CREATE INDEX "TableConstraint_tableId_idx" ON "TableConstraint"("tableId");
CREATE UNIQUE INDEX "TableConstraintColumn_constraintId_columnId_key" ON "TableConstraintColumn"("constraintId", "columnId");
CREATE INDEX "TableConstraintColumn_columnId_idx" ON "TableConstraintColumn"("columnId");

ALTER TABLE "ProjectConstraintNamingRule" ADD CONSTRAINT "ProjectConstraintNamingRule_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TableConstraint" ADD CONSTRAINT "TableConstraint_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "TableNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TableConstraintColumn" ADD CONSTRAINT "TableConstraintColumn_constraintId_fkey" FOREIGN KEY ("constraintId") REFERENCES "TableConstraint"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TableConstraintColumn" ADD CONSTRAINT "TableConstraintColumn_columnId_fkey" FOREIGN KEY ("columnId") REFERENCES "ColumnDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

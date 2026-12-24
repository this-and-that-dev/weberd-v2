CREATE TYPE "ColumnDbmsAttributeKind" AS ENUM ('MATERIALIZED', 'ALIAS', 'EPHEMERAL', 'CODEC', 'TTL');

CREATE TABLE "ColumnDbmsAttribute" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "columnId" TEXT NOT NULL,
    "kind" "ColumnDbmsAttributeKind" NOT NULL,
    "expression" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ColumnDbmsAttribute_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ColumnDbmsAttribute_columnId_kind_key"
    ON "ColumnDbmsAttribute"("columnId", "kind");

CREATE UNIQUE INDEX "ColumnDbmsAttribute_columnId_sortOrder_key"
    ON "ColumnDbmsAttribute"("columnId", "sortOrder");

CREATE INDEX "ColumnDbmsAttribute_projectId_idx"
    ON "ColumnDbmsAttribute"("projectId");

CREATE INDEX "ColumnDbmsAttribute_tableId_idx"
    ON "ColumnDbmsAttribute"("tableId");

CREATE INDEX "ColumnDbmsAttribute_columnId_idx"
    ON "ColumnDbmsAttribute"("columnId");

ALTER TABLE "ColumnDbmsAttribute"
    ADD CONSTRAINT "ColumnDbmsAttribute_columnId_fkey"
    FOREIGN KEY ("tableId", "columnId") REFERENCES "ColumnDefinition"("tableId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE;

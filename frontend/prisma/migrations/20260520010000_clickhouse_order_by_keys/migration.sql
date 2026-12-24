CREATE TABLE "TableClickHouseOrderByKey" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "columnId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TableClickHouseOrderByKey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TableClickHouseOrderByKey_tableId_columnId_key"
    ON "TableClickHouseOrderByKey"("tableId", "columnId");

CREATE UNIQUE INDEX "TableClickHouseOrderByKey_tableId_sortOrder_key"
    ON "TableClickHouseOrderByKey"("tableId", "sortOrder");

CREATE INDEX "TableClickHouseOrderByKey_projectId_idx"
    ON "TableClickHouseOrderByKey"("projectId");

CREATE INDEX "TableClickHouseOrderByKey_tableId_idx"
    ON "TableClickHouseOrderByKey"("tableId");

CREATE INDEX "TableClickHouseOrderByKey_columnId_idx"
    ON "TableClickHouseOrderByKey"("columnId");

CREATE UNIQUE INDEX "ColumnDefinition_tableId_id_key"
    ON "ColumnDefinition"("tableId", "id");

ALTER TABLE "TableClickHouseOrderByKey"
    ADD CONSTRAINT "TableClickHouseOrderByKey_tableId_fkey"
    FOREIGN KEY ("tableId") REFERENCES "TableNode"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TableClickHouseOrderByKey"
    ADD CONSTRAINT "TableClickHouseOrderByKey_columnId_fkey"
    FOREIGN KEY ("tableId", "columnId") REFERENCES "ColumnDefinition"("tableId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE;

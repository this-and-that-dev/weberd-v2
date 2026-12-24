ALTER TABLE "ColumnDefinition" RENAME COLUMN "nullable" TO "notNull";

UPDATE "ColumnDefinition"
SET "notNull" = NOT "notNull";

ALTER TABLE "ColumnDefinition"
ALTER COLUMN "notNull" SET DEFAULT false;

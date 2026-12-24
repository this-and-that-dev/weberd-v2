ALTER TABLE "Project"
  ADD COLUMN "isShareEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "shareToken" TEXT;

UPDATE "Project"
SET "shareToken" = md5(random()::text || clock_timestamp()::text || "id");

ALTER TABLE "Project"
  ALTER COLUMN "shareToken" SET NOT NULL;

CREATE UNIQUE INDEX "Project_shareToken_key" ON "Project"("shareToken");

DELETE FROM "ProjectMember"
WHERE "role" = 'VIEWER';

ALTER TYPE "ProjectRole" RENAME TO "ProjectRole_old";

CREATE TYPE "ProjectRole" AS ENUM ('OWNER', 'EDITOR');

ALTER TABLE "ProjectMember"
  ALTER COLUMN "role" TYPE "ProjectRole"
  USING "role"::text::"ProjectRole";

DROP TYPE "ProjectRole_old";

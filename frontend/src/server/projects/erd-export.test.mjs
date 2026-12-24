import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const projectExportRouteSource = readFileSync(
  new URL("../../app/api/projects/[projectId]/erd-export/route.ts", import.meta.url),
  "utf8",
);
const folderExportRouteSource = readFileSync(
  new URL("../../app/api/projects/[projectId]/folders/[folderId]/erd-export/route.ts", import.meta.url),
  "utf8",
);

test("ERD export routes delegate database loading and document mapping to a server module", () => {
  assert.equal(existsSync(new URL("./erd-export.ts", import.meta.url)), true);
  assert.equal(projectExportRouteSource.includes("@/server/projects/erd-export"), true);
  assert.equal(folderExportRouteSource.includes("@/server/projects/erd-export"), true);
  assert.equal(projectExportRouteSource.includes("function buildProjectExchangeDocument"), false);
  assert.equal(folderExportRouteSource.includes("function buildExchangeDocument"), false);
  assert.equal(projectExportRouteSource.includes("@/lib/db/prisma"), false);
  assert.equal(folderExportRouteSource.includes("@/lib/db/prisma"), false);
});

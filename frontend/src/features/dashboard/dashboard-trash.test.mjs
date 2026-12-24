import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = process.cwd();

test("프로젝트 삭제는 소프트 삭제와 공유 링크 비활성화를 수행하고 복구/영구 삭제 액션을 제공한다", () => {
  const schema = fs.readFileSync(path.join(frontendRoot, "prisma/schema.prisma"), "utf8");
  const platform = fs.readFileSync(path.join(frontendRoot, "src/server/actions/platform.ts"), "utf8");
  const permissions = fs.readFileSync(path.join(frontendRoot, "src/server/projects/permissions.ts"), "utf8");

  assert.match(schema, /deletedAt\s+DateTime\?/);
  assert.match(schema, /deletedById\s+String\?/);
  assert.match(platform, /deletedAt:\s*new Date\(\)/);
  assert.match(platform, /isShareEnabled:\s*false/);
  assert.match(platform, /export async function restoreProjectAction/);
  assert.match(platform, /export async function permanentlyDeleteProjectAction/);
  assert.match(permissions, /export async function requireDeletedProjectOwner/);
  assert.match(permissions, /deletedAt:\s*null/);
  assert.match(permissions, /AND p\."deletedAt" IS NULL/);
});

test("프로젝트 활성 조회와 공유 링크 조회는 소프트 삭제된 프로젝트를 제외하고 휴지통 목록을 별도 조회한다", () => {
  const queries = fs.readFileSync(path.join(frontendRoot, "src/server/projects/queries.ts"), "utf8");
  const dashboardPage = fs.readFileSync(path.join(frontendRoot, "src/app/dashboard/page.tsx"), "utf8");
  const trashSection = fs.readFileSync(
    path.join(frontendRoot, "src/features/dashboard/dashboard-trash-section.tsx"),
    "utf8",
  );

  assert.match(queries, /export async function listDeletedProjectsForUser/);
  assert.match(dashboardPage, /listDeletedProjectsForUser/);
  assert.match(trashSection, /restoreProjectAction/);
  assert.match(trashSection, /permanentlyDeleteProjectAction/);
  assert.match(trashSection, /프로젝트 영구 삭제 확인/);
});

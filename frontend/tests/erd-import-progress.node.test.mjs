import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  getImportProgressPercent,
  getImportProgressMinimumDurationMs,
  getImportProgressStepState,
  getNextImportProgressStepIndex,
  importProgressStepIntervalMs,
  exportProgressSteps,
  importProgressSteps,
  isLargeImportPreview,
} from "../src/features/projects/erd-import-progress.ts";

test("defines the visible import progress stages in processing order", () => {
  assert.deepEqual(
    importProgressSteps.map((step) => step.label),
    ["파일 업로드", "형식 판별", "파싱/검증", "업무/ERD 저장", "테이블 저장", "컬럼 저장", "제약/관계 저장", "완료 대기"],
  );
});

test("marks previous import steps as complete while the active step is current", () => {
  const states = importProgressSteps.map((_, index) => getImportProgressStepState(true, 2, index));

  assert.deepEqual(states, ["complete", "complete", "current", "waiting", "waiting", "waiting", "waiting", "waiting"]);
});

test("keeps every import progress step waiting before submit starts", () => {
  const states = importProgressSteps.map((_, index) => getImportProgressStepState(false, 2, index));

  assert.deepEqual(states, ["waiting", "waiting", "waiting", "waiting", "waiting", "waiting", "waiting", "waiting"]);
});

test("advances import progress until the last visible step", () => {
  assert.equal(getNextImportProgressStepIndex(0, importProgressSteps.length), 1);
  assert.equal(getNextImportProgressStepIndex(7, importProgressSteps.length), 7);
});

test("calculates compact progress bar percent from the active step", () => {
  assert.equal(getImportProgressPercent(false, 0, importProgressSteps.length), 0);
  assert.equal(getImportProgressPercent(true, 0, importProgressSteps.length), 13);
  assert.equal(getImportProgressPercent(true, 3, importProgressSteps.length), 50);
  assert.equal(getImportProgressPercent(true, 7, importProgressSteps.length), 100);
});

test("keeps successful imports on the progress panel until every step can be shown", () => {
  assert.equal(getImportProgressMinimumDurationMs(0), importProgressStepIntervalMs);
  assert.equal(getImportProgressMinimumDurationMs(1), importProgressStepIntervalMs);
  assert.equal(getImportProgressMinimumDurationMs(importProgressSteps.length), importProgressStepIntervalMs * importProgressSteps.length);
});

test("detects large import previews from business, table, or column volume", () => {
  const basePreview = {
    documentCount: 1,
    totals: {
      tables: 10,
      columns: 100,
      constraints: 0,
      relationships: 0,
    },
  };

  assert.equal(isLargeImportPreview(basePreview), false);
  assert.equal(isLargeImportPreview({ ...basePreview, documentCount: 10 }), true);
  assert.equal(isLargeImportPreview({ ...basePreview, totals: { ...basePreview.totals, tables: 500 } }), true);
  assert.equal(isLargeImportPreview({ ...basePreview, totals: { ...basePreview.totals, columns: 10_000 } }), true);
  assert.equal(isLargeImportPreview({ ...basePreview, totals: { ...basePreview.totals, relationships: 1_000 } }), true);
});

test("defines the visible export progress stages in processing order", () => {
  assert.deepEqual(
    exportProgressSteps.map((step) => step.label),
    ["데이터 조회", "파일 구성", "다운로드 준비"],
  );
});

test("uses fetch download flow for project export instead of direct links", async () => {
  const source = await readFile(new URL("../src/features/projects/project-edit-form.tsx", import.meta.url), "utf8");

  assert.match(source, /fetch\(`\/api\/projects\/\$\{projectId\}\/erd-export\?format=\$\{format\}`/);
  assert.match(source, /URL\.createObjectURL\(blob\)/);
  assert.match(source, /downloadLink\.click\(\)/);
  assert.doesNotMatch(source, /href=\{`\/api\/projects\/\$\{projectId\}\/erd-export\?format=\$\{format\}`\}/);
});

test("keeps import change log creation inside the per-document import loop", async () => {
  const source = await readFile(new URL("../src/server/actions/platform.ts", import.meta.url), "utf8");
  const importActionStart = source.indexOf("export async function importErdFileAction");
  const memberActionStart = source.indexOf("export async function addMemberAction", importActionStart);
  const importActionSource = source.slice(importActionStart, memberActionStart);
  const transactionReturnIndex = importActionSource.indexOf("folderId: importedFolderIds[0]");
  const folderChangeLogIndex = importActionSource.indexOf("targetId: folder.id");
  const diagramChangeLogIndex = importActionSource.indexOf("targetId: diagram.id");

  assert.ok(folderChangeLogIndex > -1);
  assert.ok(diagramChangeLogIndex > -1);
  assert.ok(folderChangeLogIndex < transactionReturnIndex);
  assert.ok(diagramChangeLogIndex < transactionReturnIndex);
  assert.doesNotMatch(
    importActionSource,
    /\n    }\n\n    await createProjectChangeLog\(tx, \{\n      projectId: parsed\.data\.projectId,\n      actorId: user\.id,\n      targetType: ProjectChangeTargetType\.FOLDER,/,
  );
});

test("uses an extended transaction timeout for ERD file imports", async () => {
  const source = await readFile(new URL("../src/server/actions/platform.ts", import.meta.url), "utf8");
  const importActionStart = source.indexOf("export async function importErdFileAction");
  const memberActionStart = source.indexOf("export async function addMemberAction", importActionStart);
  const importActionSource = source.slice(importActionStart, memberActionStart);

  assert.match(importActionSource, /prisma\.\$transaction\(\s*async \(tx\) =>/);
  assert.match(importActionSource, /timeout:\s*60_000/);
  assert.match(importActionSource, /maxWait:\s*15_000/);
});

test("uses batch createMany for import tables, columns, constraints, joins, and relationships", async () => {
  const source = await readFile(new URL("../src/server/actions/platform.ts", import.meta.url), "utf8");
  const importActionStart = source.indexOf("export async function importErdFileAction");
  const memberActionStart = source.indexOf("export async function addMemberAction", importActionStart);
  const importActionSource = source.slice(importActionStart, memberActionStart);

  assert.match(importActionSource, /tx\.tableNode\.createMany\(/);
  assert.match(importActionSource, /tx\.columnDefinition\.createMany\(/);
  assert.match(importActionSource, /tx\.tableConstraint\.createMany\(/);
  assert.match(importActionSource, /tx\.tableConstraintColumn\.createMany\(/);
  assert.match(importActionSource, /tx\.relationship\.createMany\(/);
  assert.doesNotMatch(importActionSource, /tx\.columnDefinition\.create\(/);
  assert.doesNotMatch(importActionSource, /tx\.relationship\.create\(/);
});

test("limits the Prisma pg pool for Supabase session pool compatibility", async () => {
  const source = await readFile(new URL("../src/lib/db/prisma.ts", import.meta.url), "utf8");

  assert.match(source, /max:\s*databasePoolMax/);
  assert.match(source, /WEBERD_DB_POOL_MAX/);
  assert.match(source, /Math\.min\(parsedPoolMax,\s*5\)/);
});

test("reflects the detected import preview format in the import selectbox", async () => {
  const source = await readFile(new URL("../src/features/projects/project-edit-form.tsx", import.meta.url), "utf8");

  assert.match(source, /setImportFormat\(""\)/);
  assert.match(source, /setImportFormat\(payload\.format\)/);
});

test("normalizes import column types before preview and final import persistence", async () => {
  const previewRouteSource = await readFile(
    new URL("../src/app/api/projects/[projectId]/erd-import-preview/route.ts", import.meta.url),
    "utf8",
  );
  const platformSource = await readFile(new URL("../src/server/actions/platform.ts", import.meta.url), "utf8");
  const importActionStart = platformSource.indexOf("export async function importErdFileAction");
  const memberActionStart = platformSource.indexOf("export async function addMemberAction", importActionStart);
  const importActionSource = platformSource.slice(importActionStart, memberActionStart);

  assert.match(previewRouteSource, /normalizeImportDocumentsForProjectDbms\(documents,\s*project\.dbmsType\)/);
  assert.match(importActionSource, /normalizeImportDocumentsForProjectDbms\(.*projectDbmsType/s);
  assert.match(importActionSource, /documents\.forEach\(\(document\) => validateImportDocument\(document, failImport\)\)/);
});

test("applies selected import scope before final import persistence", async () => {
  const platformSource = await readFile(new URL("../src/server/actions/platform.ts", import.meta.url), "utf8");
  const schemaSource = await readFile(new URL("../src/server/actions/platform/schemas.ts", import.meta.url), "utf8");
  const importActionStart = platformSource.indexOf("export async function importErdFileAction");
  const memberActionStart = platformSource.indexOf("export async function addMemberAction", importActionStart);
  const importActionSource = platformSource.slice(importActionStart, memberActionStart);

  assert.match(schemaSource, /selection:\s*z\.string\(\)\.optional\(\)/);
  assert.match(importActionSource, /parseImportSelection\(importData\.selection, failImport\)/);
  assert.match(importActionSource, /applyErdImportSelection\(/);
  assert.match(importActionSource, /선택한 가져오기 대상이 없습니다/);
});

test("waits for the import progress flow before navigating after success", async () => {
  const source = await readFile(new URL("../src/features/projects/project-edit-form.tsx", import.meta.url), "utf8");

  assert.match(source, /const importStartedAt = Date\.now\(\)/);
  assert.match(source, /await waitForImportProgressCompletion\(importStartedAt\)/);
  assert.ok(source.indexOf("await waitForImportProgressCompletion(importStartedAt)") < source.indexOf("window.location.assign"));
});

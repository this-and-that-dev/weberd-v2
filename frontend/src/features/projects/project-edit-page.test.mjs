import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  MAX_ERD_IMPORT_FILE_SIZE_BYTES,
  MAX_ERD_IMPORT_FILE_SIZE_LABEL,
  MAX_ERD_IMPORT_FILE_SIZE_MB,
} from "../../lib/erd-exchange/limits.ts";

const editPageSource = readFileSync(new URL("../../app/projects/[projectId]/edit/page.tsx", import.meta.url), "utf8");
const editFormSource = readFileSync(new URL("./project-edit-form.tsx", import.meta.url), "utf8");
const editFormPropsSource = editFormSource.slice(
  editFormSource.indexOf("type ProjectEditFormProps"),
  editFormSource.indexOf("export function ProjectEditForm"),
);
const platformActionsSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
const projectQueriesSource = readFileSync(new URL("../../server/projects/queries.ts", import.meta.url), "utf8");
const importRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/erd-import/route.ts", import.meta.url), "utf8");
const importPreviewRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/erd-import-preview/route.ts", import.meta.url), "utf8");

test("project edit page trusts server-filtered selectable members", () => {
  assert.equal(editPageSource.includes(".filter((member) => member.id !== user.id)"), false);
  assert.equal(editPageSource.includes("selectableMembers = availableMembers.map"), true);
});

test("project edit page back link returns to the dashboard", () => {
  assert.equal(editPageSource.includes('href="/"'), true);
  assert.equal(editPageSource.includes("대시보드로 돌아가기"), true);
  assert.equal(editPageSource.includes("border border-border-subtle px-2"), false);
  assert.equal(editPageSource.includes('href={`/projects/${projectId}`}'), false);
  assert.equal(editPageSource.includes("프로젝트로 돌아가기"), false);
});

test("project edit page does not keep unreachable import success query props", () => {
  const importActionStart = platformActionsSource.indexOf("export async function importErdFileAction");
  const memberActionStart = platformActionsSource.indexOf("export async function addMemberAction", importActionStart);
  const importActionSource = platformActionsSource.slice(importActionStart, memberActionStart);

  assert.match(importActionSource, /redirect\(appendQuery\(`\/projects\/\$\{imported\.projectId\}\?folderId=\$\{imported\.folderId\}`/);
  assert.equal(editPageSource.includes("imported?: string;"), false);
  assert.equal(editPageSource.includes("importWarning?: string;"), false);
  assert.equal(editPageSource.includes("imported={query.imported}"), false);
  assert.equal(editPageSource.includes("importWarning={query.importWarning}"), false);
  assert.equal(editFormPropsSource.includes("imported?: string;"), false);
  assert.equal(editFormPropsSource.includes("importWarning?: string;"), false);
  assert.equal(editFormSource.includes("ERD 파일을 가져왔습니다."), false);
});

test("project edit settings query owns the owner permission check", () => {
  const settingsQueryStart = projectQueriesSource.indexOf("export async function getProjectSettingsForUser");
  const shareQueryStart = projectQueriesSource.indexOf("export async function getProjectShareMembersForUser", settingsQueryStart);
  const settingsQuerySource = projectQueriesSource.slice(settingsQueryStart, shareQueryStart);

  assert.equal(editPageSource.includes("requireProjectOwner"), false);
  assert.equal(settingsQuerySource.includes("requireProjectOwner(projectId, userId)"), true);
  assert.equal(settingsQuerySource.includes("requireProjectRole(projectId, userId)"), false);
});

test("ERD import file size limit is 20MB across preview and submit paths", () => {
  assert.equal(MAX_ERD_IMPORT_FILE_SIZE_MB, 20);
  assert.equal(MAX_ERD_IMPORT_FILE_SIZE_BYTES, 20 * 1024 * 1024);
  assert.equal(MAX_ERD_IMPORT_FILE_SIZE_LABEL, "20MB");
  assert.equal(editFormSource.includes("MAX_ERD_IMPORT_FILE_SIZE_LABEL"), true);
  assert.equal(platformActionsSource.includes("MAX_ERD_IMPORT_FILE_SIZE_BYTES"), true);
  assert.equal(platformActionsSource.includes("MAX_ERD_IMPORT_FILE_SIZE_LABEL"), true);
  assert.equal(importPreviewRouteSource.includes("MAX_ERD_IMPORT_FILE_SIZE_BYTES"), true);
  assert.equal(importPreviewRouteSource.includes("MAX_ERD_IMPORT_FILE_SIZE_LABEL"), true);
  assert.equal(platformActionsSource.includes("2 * 1024 * 1024"), false);
  assert.equal(importPreviewRouteSource.includes("2 * 1024 * 1024"), false);
});

test("ERD import errors stay in the current exchange layer", () => {
  assert.equal(editFormSource.includes("action={importErdFileAction}"), false);
  assert.equal(editFormSource.includes("onSubmit={handleImportSubmit}"), true);
  assert.equal(editFormSource.includes("fetch(`/api/projects/${projectId}/erd-import`"), true);
  assert.equal(editFormSource.includes("setImportSubmitError(payload.message"), true);
  assert.equal(importRouteSource.includes("return NextResponse.json("), true);
  assert.equal(importRouteSource.includes("{ message: error instanceof Error ? error.message"), true);
  assert.equal(importRouteSource.includes("{ status: 400 }"), true);
});

test("ERD import preview keeps a taller parsed data list", () => {
  assert.equal(editFormSource.includes("mt-3 max-h-28 overflow-auto"), false);
  assert.equal(editFormSource.includes("max-h-60 overflow-auto"), true);
});

test("ERD import preview surfaces blocking validation issues before import", () => {
  assert.match(editFormSource, /preview\.blockingIssueCount > 0/);
  assert.match(editFormSource, /차단 오류 \{preview\.blockingIssueCount\}/);
  assert.match(editFormSource, /경고 \{preview\.warningCount\}/);
  assert.match(editFormSource, /검증 문제 \{preview\.blockingIssueCount\}/);
  assert.match(editFormSource, /defaultPreviewTab = hasBlockingIssues \? "issues" : "data"/);
  assert.match(editFormSource, /원본 컬럼 비교/);
  assert.match(editFormSource, /컬럼명 비교는 대소문자를 구분하지 않습니다/);
  assert.match(editFormSource, /getImportPreviewBlockingIssueCountForSelection\(importPreview, importSelectionPayload\)/);
  assert.match(editFormSource, /disabled=\{disabled \|\| pending \|\| blockingIssueCount > 0\}/);
  assert.match(editFormSource, /`검증 문제 \$\{blockingIssueCount\}개`/);
  assert.match(editFormSource, /issue\.tableKey === table\.key/);
  assert.match(editFormSource, /issue\.tableDisplayName/);
});

test("ERD import preview supports partial selection by business and table", () => {
  assert.match(editFormSource, /const \[importSelection, setImportSelection\]/);
  assert.match(editFormSource, /name="selection"/);
  assert.match(editFormSource, /getImportSelectionPayload\(importPreview, importSelection\)/);
  assert.match(editFormSource, /테이블 \{selectedTotals\.tables\}\/\{preview\.totals\.tables\} 선택/);
  assert.match(editFormSource, /전체/);
  assert.match(editFormSource, /일부/);
  assert.match(editFormSource, /제외/);
  assert.match(editFormSource, /aria-pressed/);
  assert.match(editFormSource, /toggleImportDocumentSelection/);
  assert.match(editFormSource, /toggleImportTableSelection/);
});

test("ERD import input area supports DDL without changing the preview panels", () => {
  assert.match(editFormSource, /const \[importSourceType, setImportSourceType\]/);
  assert.match(editFormSource, /name="sourceType"/);
  assert.match(editFormSource, /value="ddl"/);
  assert.match(editFormSource, /name="ddlText"/);
  assert.match(editFormSource, /DDL 문/);
  assert.match(editFormSource, /\.sql, \.ddl, \.txt/);
  assert.match(importPreviewRouteSource, /formData\.get\("ddlText"\)/);
  assert.match(platformActionsSource, /importData\.sourceType === "ddl"/);
  assert.equal(editFormSource.includes("function ImportPreviewPanel"), true);
  assert.equal(editFormSource.includes("function ImportSelectionPanel"), true);
  assert.equal(editFormSource.includes("function ImportProgressPanel"), true);
});

test("ERD import dialog is wider than the export dialog", () => {
  assert.match(editFormSource, /exchangeLayer === "import" \? "max-w-3xl" : "max-w-xl"/);
});

test("project edit form shows contextual explanations as field help on one-column layouts", () => {
  assert.equal(editPageSource.includes("hidden space-y-3 rounded-md border border-border-subtle p-4 lg:block"), true);
  assert.equal(editFormSource.includes("lg:hidden"), true);
  assert.equal(editFormSource.includes("생성 후 DBMS는 변경할 수 없습니다."), true);
  assert.equal(editFormSource.includes("업무 폴더는 별도 관리 영역에서 변경하세요."), true);
  assert.equal(editFormSource.includes("추가한 회원은 현재 멤버로 등록됩니다."), true);
  assert.equal(editFormSource.includes("추가한 멤버는 편집자로 등록됩니다."), false);
  assert.equal(editPageSource.includes("새 멤버는 현재 멤버로 추가됩니다."), true);
  assert.equal(editPageSource.includes("새 멤버는 편집자로만 추가할 수 있습니다."), false);
  assert.equal(editFormSource.includes("저장 후 프로젝트 상세 화면으로 이동합니다."), true);
});

test("project edit inline explanations are subtle callouts, not full cards", () => {
  assert.equal(editFormSource.includes("<ProjectEditInlineHint"), false);
  assert.equal(editFormSource.includes("rounded-md border border-border-subtle bg-surface-muted p-3 lg:hidden"), false);
  assert.equal(editFormSource.includes("border-l border-border-subtle pl-3 text-xs leading-5 text-text-secondary lg:hidden"), false);
  assert.equal(editFormSource.includes("rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden"), true);
});

test("project edit page avoids a nested input card on one-column layouts", () => {
  assert.equal(editPageSource.includes("space-y-5 rounded-md border border-border-subtle p-4"), false);
  assert.equal(editPageSource.includes("space-y-5 lg:rounded-md lg:border lg:border-border-subtle lg:p-4"), true);
});

test("project edit page uses the folder tree icon for workspace structure guidance", () => {
  assert.equal(editPageSource.includes("FolderTree"), true);
  assert.equal(editPageSource.includes("<FolderTree size={16} aria-hidden />"), true);
});

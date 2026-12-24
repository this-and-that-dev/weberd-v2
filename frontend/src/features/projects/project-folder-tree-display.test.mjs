import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./project-folder-tree.tsx", import.meta.url), "utf8");
const folderActionMenuSource = source.slice(
  source.indexOf("function FolderActionMenu"),
  source.indexOf("export function CreateTableMenu"),
);
const createTableMenuSource = source.slice(source.indexOf("export function CreateTableMenu"));

test("table list stacks display name and physical table name on separate truncated lines", () => {
  assert.equal(source.includes("table.displayName ?"), true);
  assert.equal(source.includes('className={`grid w-full rounded-md px-2 py-2 text-left hover:bg-surface-muted ${'), true);
  assert.equal(source.includes('className="grid min-w-0 gap-0.5"'), true);
  assert.equal(source.includes('title={table.displayName || table.name}'), true);
  assert.equal(source.includes('className="truncate text-xs font-semibold"'), true);
  assert.equal(source.includes('title={table.name}'), true);
  assert.equal(source.includes('className="truncate font-mono text-[11px] text-text-muted"'), true);
  assert.equal(source.includes("{table.name}"), true);
});

test("table list metadata omits relationship count", () => {
  assert.equal(source.includes("컬럼 {table.columnCount}개"), true);
  assert.equal(source.includes("컬럼 {table.columnCount}개 · 관계 {table.relationshipCount}개"), false);
});

test("folder summary omits relationship count and shows compact updated date", () => {
  assert.equal(source.includes("테이블 {folder.tableCount}개 · {folder.latestUpdatedAtText}"), true);
  assert.equal(source.includes("테이블 {folder.tableCount}개 · 관계 {folder.relationshipCount}개 · {folder.latestUpdatedAtText}"), false);
});

test("folder row uses open icon for the selected folder and closed icon otherwise", () => {
  assert.equal(source.includes("FolderClosed"), true);
  assert.equal(source.includes("FolderOpen"), true);
  assert.equal(source.includes("isSelected ? <FolderOpen size={17} className=\"shrink-0 fill-accent-muted text-accent\" aria-hidden /> : <FolderClosed size={16} className=\"shrink-0 text-text-secondary\" aria-hidden />"), true);
});

test("folder row separates folder selection from table list expansion", () => {
  assert.equal(source.includes("const [expandedFolderId, setExpandedFolderId] = useState<string | null>(null);"), true);
  assert.equal(source.includes("const isExpanded = expandedFolderId === folder.id;"), true);
  assert.equal(source.includes('aria-label={isExpanded ? "테이블 목록 접기" : "테이블 목록 펼치기"}'), false);
  assert.equal(source.includes("grid-cols-[auto_minmax(0,1fr)_auto]"), false);
  assert.equal(source.includes("grid-cols-[minmax(0,1fr)_auto]"), true);
  assert.equal(source.includes("function toggleTablePanel(folderId: string)"), true);
  assert.equal(source.includes("setExpandedFolderId((currentFolderId) => (currentFolderId === folderId ? null : folderId));"), true);
  assert.equal(source.includes("getExpandedFolderIdsAfterToggle"), false);
  assert.equal(source.includes("getExpandedFolderIdsAfterSelection"), false);
});

test("folder row exposes a compact table list toggle near the folder actions", () => {
  assert.equal(source.includes('aria-controls={tableListId}'), true);
  assert.equal(source.includes('aria-label={isExpanded ? `${folder.name} 테이블 목록 닫기` : `${folder.name} 테이블 목록 보기`}'), true);
  assert.equal(source.includes('<Table2 size={15} aria-hidden />'), true);
});

test("folder tree keeps breathing room below the last expanded table panel", () => {
  assert.equal(source.includes('className="divide-y divide-border-subtle pb-6"'), true);
});

test("empty folder state keeps guidance without a duplicate create action", () => {
  assert.equal(source.includes("첫 업무 폴더를 만들어 ERD 작업을 시작하세요."), true);
  assert.equal(source.includes("onCreateFolderClick"), false);
  assert.equal(source.includes("<FolderPlus size={14} aria-hidden />"), false);
  assert.equal(source.includes(">\n              업무 폴더 만들기\n"), false);
});

test("selected folder does not add extra bottom padding when table list is closed", () => {
  assert.equal(source.includes('isSelected ? "bg-accent-muted" : ""'), true);
  assert.equal(source.includes('isExpanded ? "pb-3" : ""'), true);
  assert.equal(source.includes('isExpanded ? "" : "pb-5"'), false);
  assert.equal(source.includes("className={folderClassName}"), true);
});

test("expanded folders use the same bottom spacing regardless of position", () => {
  assert.equal(source.includes("folders.map((folder) => {"), true);
  assert.equal(source.includes("folderIndex"), false);
  assert.equal(source.includes("isLastFolder"), false);
  assert.equal(source.includes('isExpanded && isLastFolder ? "pb-5" : ""'), false);
});

test("new table action is placed in the table list header", () => {
  assert.equal(source.includes('className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2"'), true);
  assert.equal(source.includes('<div className="mb-2">\n                    <CreateTableMenu'), false);
});

test("expanded table section keeps a plain table heading with table count as secondary text", () => {
  assert.equal(source.includes('aria-label={`${folder.name} 업무 테이블`}'), true);
  assert.equal(source.includes('<span className="text-xs font-semibold text-text-secondary">테이블</span>'), true);
  assert.equal(source.includes('<span className="text-[11px] text-text-muted">테이블 {folder.tables.length}개</span>'), true);
  assert.equal(source.includes('{folder.name} · {folder.tables.length}개'), false);
  assert.equal(source.includes('rounded-full bg-accent-muted'), false);
});

test("expanded table section uses a bordered panel instead of a loose tinted block", () => {
  assert.equal(source.includes('className="mx-3 rounded-md border border-border-subtle bg-surface"'), true);
  assert.equal(source.includes('className="border-t border-border-subtle bg-surface/70 px-3 py-3"'), false);
});

test("expanded table panel keeps the bottom spacing inside the selected folder area", () => {
  assert.equal(source.includes('className="space-y-1 p-2 pb-4"'), true);
  assert.equal(source.includes('className="m-2 mb-4 rounded-md border border-dashed border-border px-3 py-4"'), true);
  assert.equal(source.includes('<div aria-hidden className="h-5" />'), false);
});

test("folder action trigger is a borderless ghost button", () => {
  assert.equal(source.includes('"bg-accent-muted text-accent"'), true);
  assert.equal(source.includes('"bg-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary"'), true);
  assert.equal(source.includes('className={`inline-flex size-8 items-center justify-center rounded-md ${'), true);
});

test("inline new table action keeps the title from wrapping", () => {
  assert.equal(source.includes('isPrimary ? "relative" : "relative ml-auto shrink-0"'), true);
  assert.equal(source.includes("size-7"), true);
  assert.equal(source.includes("{isPrimary ? \"새 테이블\" : null}"), true);
  assert.equal(source.includes('"group w-full"'), false);
});

test("inline new table action combines a table icon with a visible plus badge", () => {
  assert.equal(source.includes("Table2"), true);
  assert.equal(source.includes('<span className="relative inline-flex size-4 items-center justify-center" aria-hidden>'), true);
  assert.equal(source.includes("<Table2 size={15} />"), true);
  assert.equal(source.includes('<Plus className="absolute -right-1 -top-1 rounded-full bg-surface" size={9} />'), true);
  assert.equal(source.includes("Grid2x2Plus"), false);
  assert.equal(source.includes("<Plus size={isPrimary ? 16 : 14} aria-hidden />"), false);
});

test("new table action uses a floating panel instead of details dropdown", () => {
  assert.equal(source.includes('import { createPortal } from "react-dom";'), true);
  assert.equal(createTableMenuSource.includes("isCreateTablePanelOpen"), true);
  assert.equal(createTableMenuSource.includes("setIsCreateTablePanelOpen"), true);
  assert.equal(createTableMenuSource.includes("CloseDetailsButton"), false);
  assert.equal(createTableMenuSource.includes("<details"), false);
  assert.equal(createTableMenuSource.includes("<summary"), false);
  assert.equal(createTableMenuSource.includes('aria-expanded={isCreateTablePanelOpen}'), true);
  assert.equal(createTableMenuSource.includes("createPortal("), true);
  assert.equal(createTableMenuSource.includes('className="fixed z-50 w-72 rounded-md border border-border-subtle bg-surface p-3 shadow-lg"'), true);
  assert.equal(createTableMenuSource.includes("style={createFlyoutPanelStyle(panelAnchor)}"), true);
  assert.equal(createTableMenuSource.includes("<textarea"), true);
  assert.equal(createTableMenuSource.includes("min-h-20"), true);
  assert.equal(createTableMenuSource.includes('placeholder="테이블 설명"'), true);
  assert.equal(createTableMenuSource.includes('aria-label="새 테이블 패널 닫기"'), true);
  assert.equal(createTableMenuSource.includes("setIsCreateTablePanelOpen(false)"), true);
});

test("folder action menu uses a floating panel and textarea description", () => {
  assert.equal(source.includes('import { createPortal } from "react-dom";'), true);
  assert.equal(folderActionMenuSource.includes("isFolderActionPanelOpen"), true);
  assert.equal(folderActionMenuSource.includes("setIsFolderActionPanelOpen"), true);
  assert.equal(folderActionMenuSource.includes("CloseDetailsButton"), false);
  assert.equal(folderActionMenuSource.includes("<details"), false);
  assert.equal(folderActionMenuSource.includes("<summary"), false);
  assert.equal(folderActionMenuSource.includes('aria-expanded={isFolderActionPanelOpen}'), true);
  assert.equal(folderActionMenuSource.includes("createPortal("), true);
  assert.equal(folderActionMenuSource.includes('className="fixed z-50 w-72 rounded-md border border-border-subtle bg-surface p-3 shadow-lg"'), true);
  assert.equal(folderActionMenuSource.includes("style={createFlyoutPanelStyle(panelAnchor)}"), true);
  assert.equal(folderActionMenuSource.includes('aria-label="업무 폴더 액션 패널 닫기"'), true);
  assert.equal(folderActionMenuSource.includes("<textarea"), true);
  assert.equal(folderActionMenuSource.includes("min-h-20"), true);
  assert.equal(folderActionMenuSource.includes("setIsFolderActionPanelOpen(false)"), true);
});

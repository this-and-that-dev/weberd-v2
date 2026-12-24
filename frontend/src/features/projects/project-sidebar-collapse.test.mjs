import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  projectSidebarCollapsedStorageKey,
  getProjectSidebarToggleLabel,
  getProjectWorkspaceGridColumns,
} from "./project-sidebar-collapse.mjs";

const workspaceSource = readFileSync(new URL("./project-editor-workspace.tsx", import.meta.url), "utf8");
const workspaceClientSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");
const projectHeaderSource = readFileSync(new URL("./project-header.tsx", import.meta.url), "utf8");
const sidebarCollapseSource = readFileSync(new URL("./project-sidebar-collapse.mjs", import.meta.url), "utf8");
const sidebarToggleSource = readFileSync(new URL("./project-sidebar-toggle-button.tsx", import.meta.url), "utf8");

function getFunctionBody(source, functionName) {
  const start = source.indexOf(`function ${functionName}`);
  if (start === -1) {
    return "";
  }

  const nextFunction = source.indexOf("\nfunction ", start + 1);
  return source.slice(start, nextFunction === -1 ? undefined : nextFunction);
}

test("uses the full folder panel width when the project sidebar is expanded", () => {
  assert.equal(getProjectWorkspaceGridColumns(false), "minmax(220px, 260px) minmax(0, 1fr)");
});

test("uses a folder quick-jump rail when the project sidebar is collapsed", () => {
  assert.equal(getProjectWorkspaceGridColumns(true), "88px minmax(0, 1fr)");
});

test("keeps the same collapsed rail width when there are no folder quick jumps", () => {
  assert.equal(getProjectWorkspaceGridColumns(true), "88px minmax(0, 1fr)");
  assert.equal(workspaceSource.includes("const hasCollapsedFolderItems = collapsedFolderItems.length > 0;"), true);
  assert.equal(workspaceSource.includes("getProjectWorkspaceGridColumns(shouldShowCollapsedSidebar)"), true);
  assert.equal(workspaceSource.includes("const collapsedFolderItemBaseClassName = `group ${collapsedFolderItemOffsetClass} flex min-h-[46px]"), true);
  assert.equal(workspaceSource.includes("className={`${collapsedFolderItemBaseClassName} ${"), true);
  assert.equal(workspaceSource.includes("className={`${collapsedFolderItemBaseClassName} cursor-default border-transparent bg-transparent opacity-70`"), true);
  assert.equal(workspaceSource.includes("폴더 없음"), true);
  assert.equal(workspaceSource.includes("aria-label=\"업무 폴더 없음\""), true);
  assert.equal(workspaceSource.includes("inline-flex size-6 items-center justify-center rounded-md text-text-muted"), true);
  assert.equal(workspaceSource.includes("<FolderClosed size={14} aria-hidden />"), true);
  assert.equal(workspaceSource.includes("[writing-mode:vertical-rl]"), false);
});

test("describes the next project sidebar toggle action", () => {
  assert.equal(getProjectSidebarToggleLabel(false), "업무 폴더 패널 접기");
  assert.equal(getProjectSidebarToggleLabel(true), "업무 폴더 패널 펼치기");
});

test("collapsed project sidebar keeps visible folder jump buttons", () => {
  assert.equal(workspaceSource.includes("collapsedFolderItems"), true);
  assert.equal(workspaceSource.includes("onSelectCollapsedFolder"), true);
  assert.equal(workspaceSource.includes("FolderClosed"), true);
  assert.equal(workspaceSource.includes("FolderOpen"), true);
  assert.equal(workspaceSource.includes('aria-label={`${item.name} 업무 폴더로 이동`}'), true);
  assert.equal(workspaceSource.includes("selectedFolderId === item.id"), true);
  assert.equal(workspaceSource.includes("mr-6 ml-0"), true);
  assert.equal(workspaceSource.includes("rounded-lg border px-0.5"), true);
  assert.equal(workspaceSource.includes("border-border-subtle bg-surface"), true);
  assert.equal(workspaceSource.includes("shadow-[inset_3px_0_0_var(--accent)]"), false);
  assert.equal(workspaceSource.includes("border-transparent bg-transparent hover:border-border-subtle hover:bg-surface"), true);
  assert.equal(workspaceSource.includes("size-6"), true);
  assert.equal(workspaceSource.includes("text-[9px]"), true);
  assert.equal(workspaceSource.includes("max-w-[3rem]"), true);
  assert.equal(workspaceSource.includes("folderIconTone"), true);
  assert.equal(workspaceSource.includes("folderLabelTone"), true);
  assert.equal(workspaceSource.includes("isSelected ? \"bg-accent-muted text-accent\" : \"text-text-muted group-hover:text-text-primary\""), true);
  assert.equal(workspaceSource.includes("ring-blue-200"), false);
  assert.equal(workspaceSource.includes("isSelected ? <FolderOpen size={17} aria-hidden /> : <FolderClosed size={14} aria-hidden />"), true);
  assert.equal(workspaceSource.includes("font-medium"), true);
  assert.equal(workspaceSource.includes("isSelected ? \"text-text-secondary\" : \"text-text-muted\""), true);
  assert.equal(workspaceSource.includes("getCollapsedFolderRailLabel(item.name)"), true);
  assert.equal(workspaceSource.includes("trimmedName || \"폴더\""), true);
  assert.equal(workspaceSource.includes("shadow-lg"), false);
});

test("project workspace switches to a one-column layout below desktop width", () => {
  assert.equal(workspaceSource.includes("flex h-full min-h-0 min-w-0 flex-col overflow-hidden"), true);
  assert.equal(workspaceSource.includes("lg:grid lg:min-w-[1040px]"), true);
  assert.equal(workspaceSource.includes("hidden lg:flex lg:max-h-none lg:border-r"), true);
  assert.equal(workspaceSource.includes("max-h-[42dvh]"), false);
  assert.equal(workspaceSource.includes("lg:max-h-none"), true);
});

test("project sidebar collapsed state is persisted in local storage", () => {
  assert.equal(projectSidebarCollapsedStorageKey, "weberd.projectSidebarCollapsed");
  assert.equal(sidebarCollapseSource.includes("projectSidebarCollapsedStorageKey"), true);
  assert.equal(sidebarCollapseSource.includes("window.localStorage.getItem(projectSidebarCollapsedStorageKey)"), true);
  assert.equal(sidebarCollapseSource.includes("window.localStorage.setItem(projectSidebarCollapsedStorageKey"), true);
  assert.equal(sidebarCollapseSource.includes("projectSidebarCollapsedEventName"), true);
  assert.equal(sidebarToggleSource.includes("writeProjectSidebarCollapsed(!isSidebarCollapsed)"), true);
  assert.equal(workspaceSource.includes("useSyncExternalStore"), true);
  assert.equal(sidebarToggleSource.includes("useSyncExternalStore"), true);
});

test("expanded project sidebar uses a floating create-folder panel", () => {
  assert.equal(workspaceClientSource.includes("isCreateFolderPanelOpen"), true);
  assert.equal(workspaceClientSource.includes("setIsCreateFolderPanelOpen"), true);
  assert.equal(workspaceClientSource.includes("CloseDetailsButton"), false);
  assert.equal(workspaceClientSource.includes("<CreateFolderPanel"), true);
  assert.equal(workspaceClientSource.includes('aria-expanded={isCreateFolderPanelOpen}'), true);
  assert.equal(workspaceClientSource.includes('aria-label="새 업무 폴더 패널 닫기"'), true);
  assert.equal(workspaceClientSource.includes('absolute left-[calc(100%+0.75rem)] top-0 z-30'), true);
  assert.equal(workspaceClientSource.includes('w-72 rounded-md border border-border-subtle bg-surface p-3 shadow-lg'), true);
  assert.equal(workspaceClientSource.includes('className="relative mr-6"'), true);
  assert.equal(workspaceClientSource.includes("CreateFolderPanel"), true);
  assert.equal(workspaceClientSource.includes("<textarea"), true);
  assert.equal(workspaceClientSource.includes("min-h-20"), true);
  assert.equal(workspaceClientSource.includes('placeholder="업무 폴더 설명"'), true);
  assert.equal(workspaceClientSource.includes("setIsCreateFolderPanelOpen(false)"), true);
});

test("first create folder panel uses onboarding copy", () => {
  assert.equal(workspaceClientSource.includes('const createFolderTitle = isFirstFolder ? "첫 업무 폴더 만들기" : "새 업무 폴더";'), true);
  assert.equal(workspaceClientSource.includes('const createFolderSubmitLabel = isFirstFolder ? "업무 폴더 만들기" : "추가";'), true);
  assert.equal(workspaceClientSource.includes("{createFolderTitle}"), true);
  assert.equal(workspaceClientSource.includes("{createFolderSubmitLabel}"), true);
});

test("expanded project sidebar has actions above the table search field", () => {
  assert.equal(workspaceClientSource.includes('className={`grid min-w-0 flex-1 gap-2 ${effectiveCanEdit ? "grid-cols-2" : "grid-cols-1"}`}'), true);
  assert.equal(workspaceClientSource.includes('aria-label="새 업무 폴더"'), true);
  assert.equal(workspaceClientSource.includes('aria-label="현재 업무 DDL 생성"'), true);
  assert.equal(workspaceClientSource.indexOf('aria-label="현재 업무 DDL 생성"') < workspaceClientSource.indexOf('aria-label="테이블 또는 컬럼 검색"'), true);
  assert.equal(workspaceClientSource.includes('className={`${shouldShowSidebarActions ? "mt-2" : ""} mr-6 flex h-8 w-auto'), true);
  assert.equal(workspaceClientSource.includes('aria-label="테이블 또는 컬럼 검색"'), true);
  assert.equal(workspaceClientSource.includes('placeholder="테이블 검색"'), true);
  assert.equal(workspaceClientSource.includes("Search size={14}"), true);
  assert.equal(workspaceClientSource.includes("value={searchKeyword}"), true);
  assert.equal(workspaceClientSource.includes("setSearchKeyword(event.currentTarget.value)"), true);
  assert.equal(workspaceClientSource.includes('aria-label="검색어 지우기"'), true);
  assert.equal(workspaceClientSource.includes("setSearchKeyword(\"\")"), true);
});

test("mobile project header exposes folder table actions outside the canvas area", () => {
  assert.equal(projectHeaderSource.includes('id="project-mobile-workspace-actions"'), false);
  assert.equal(projectHeaderSource.includes('id="project-mobile-workspace-create-action"'), false);
  assert.equal(projectHeaderSource.includes('id="project-mobile-workspace-dock"'), true);
  assert.equal(projectHeaderSource.includes("inline-flex size-9 shrink-0 items-center justify-center rounded-md border-0 text-text-secondary hover:bg-surface-muted hover:text-text-primary"), true);
  assert.equal(projectHeaderSource.includes("<House size={18} aria-hidden />"), true);
  assert.equal(projectHeaderSource.includes("BrandLogo"), false);
  assert.equal(projectHeaderSource.includes('className="ml-auto inline-flex shrink-0 lg:hidden"'), false);
  assert.equal(projectHeaderSource.indexOf("<House") < projectHeaderSource.indexOf("<ProjectSwitcher"), true);
  assert.equal(projectHeaderSource.indexOf("<ProjectSwitcher") < projectHeaderSource.indexOf('id="project-mobile-workspace-dock"'), true);
  assert.equal(workspaceClientSource.includes("createPortal"), true);
  assert.equal(workspaceClientSource.includes("ProjectMobileWorkspaceActions"), true);
  assert.equal(workspaceClientSource.includes("ProjectMobileWorkspaceDock"), true);
  assert.equal(workspaceClientSource.includes("ProjectMobileCreateFolderAction"), false);
  assert.equal(workspaceClientSource.includes("useMobileWorkspaceActionsRoot"), false);
  assert.equal(workspaceClientSource.includes("useElementById"), true);
  assert.equal(workspaceClientSource.includes('useElementById("project-mobile-workspace-actions")'), false);
  assert.equal(workspaceClientSource.includes('useElementById("project-mobile-workspace-create-action")'), false);
  assert.equal(workspaceClientSource.includes('useElementById("project-mobile-workspace-dock")'), true);
  assert.equal(workspaceClientSource.includes('document.getElementById(elementId)'), true);
  assert.equal(workspaceClientSource.includes("window.cancelAnimationFrame(frame)"), true);
  assert.equal(workspaceClientSource.includes("useSyncExternalStore"), false);
  assert.equal(workspaceClientSource.includes("getMobileWorkspaceActionsRootSnapshot"), false);
  assert.equal(workspaceClientSource.includes('typeof document === "undefined" ? null : document.getElementById("project-mobile-workspace-actions")'), false);
  assert.equal(workspaceClientSource.includes("업무와 테이블 선택"), true);
  assert.equal(workspaceClientSource.includes('selectedTableName ?? selectedFolderName ?? "업무 선택"'), false);
  assert.equal(workspaceClientSource.includes("folder.tables.map"), true);
  assert.equal(getFunctionBody(workspaceClientSource, "ProjectMobileWorkspaceActions").includes("현재 업무 DDL 생성"), false);
  assert.equal(workspaceClientSource.includes('aria-label="모바일 작업 독"'), true);
  assert.equal(workspaceClientSource.includes("grid-cols-4"), true);
  assert.equal(workspaceClientSource.includes("fixed inset-x-2 bottom-[max(0.25rem,env(safe-area-inset-bottom))] z-40"), true);
  assert.equal(workspaceClientSource.includes("pb-[max(0.25rem,env(safe-area-inset-bottom))]"), true);
  assert.equal(workspaceClientSource.includes("fixed inset-x-3 bottom-3 z-40"), false);
  assert.equal(getFunctionBody(workspaceClientSource, "ProjectMobileWorkspaceDock").includes('href="/"'), true);
  assert.equal(getFunctionBody(workspaceClientSource, "ProjectMobileWorkspaceDock").includes("<House size={16} aria-hidden />"), true);
  assert.equal(workspaceClientSource.includes('"업무 선택 열기"'), true);
  assert.equal(workspaceClientSource.includes('aria-label="모바일 업무 선택 레이어"'), true);
  assert.equal(workspaceClientSource.includes("fixed inset-0 z-50 lg:hidden"), true);
  assert.equal(workspaceClientSource.includes("translate-x-0"), true);
  assert.equal(workspaceClientSource.includes("-translate-x-full"), true);
  assert.equal(workspaceClientSource.includes('aria-label="모바일 업무 선택 닫기"'), true);
  assert.equal(workspaceClientSource.includes('aria-label="모바일 새 업무 바텀 시트"'), true);
  assert.equal(workspaceClientSource.includes("translate-y-0"), true);
  assert.equal(workspaceClientSource.includes("translate-y-full"), true);
  assert.equal(workspaceClientSource.includes('aria-label="모바일 추가 작업"'), true);
  const mobileDockBody = getFunctionBody(workspaceClientSource, "ProjectMobileWorkspaceDock");
  assert.equal(mobileDockBody.includes("<>"), true);
  assert.equal(mobileDockBody.indexOf("<ProjectMobileWorkspaceActions") < mobileDockBody.indexOf("<nav"), true);
  assert.equal(getFunctionBody(workspaceClientSource, "ProjectMobileWorkspaceDock").includes("현재 업무 DDL 생성"), false);
  assert.equal(getFunctionBody(workspaceClientSource, "ProjectMobileWorkspaceDock").includes("onOpenDdlExport"), false);
  assert.equal(workspaceClientSource.includes('className="fixed inset-x-2 top-16 z-50 rounded-md border border-border-subtle bg-surface p-3 shadow-lg lg:hidden"'), false);
});

test("project sidebar toggle is exposed as a folded paper handle on the panel edge", () => {
  assert.equal(projectHeaderSource.includes("ProjectSidebarToggleButton"), false);
  assert.equal(workspaceClientSource.includes("ProjectSidebarToggleButton"), false);
  assert.equal(workspaceSource.includes("ProjectSidebarToggleButton"), true);
  assert.equal(workspaceSource.includes("absolute right-[-4px] top-6 z-20"), true);
  assert.equal(workspaceSource.includes("h-12 w-6"), true);
  assert.equal(workspaceSource.includes("rounded-r-lg rounded-l-sm"), true);
  assert.equal(workspaceSource.includes("border-l-0"), true);
  assert.equal(workspaceSource.includes("bg-surface/45"), true);
  assert.equal(workspaceSource.includes("backdrop-blur-sm"), true);
  assert.equal(workspaceSource.includes("shadow-[inset_0_1px_0_rgb(255_255_255_/_0.45),0_1px_2px_rgb(15_23_42_/_0.16)]"), true);
  assert.equal(workspaceSource.includes("shadow-[inset_1px_1px_0_rgb(255_255_255_/_0.45),0_1px_2px_rgb(15_23_42_/_0.16)]"), false);
  assert.equal(workspaceSource.includes("showIcon={false}"), true);
  assert.equal(workspaceSource.includes("before:text-[15px]"), true);
  assert.equal(workspaceSource.includes("before:content-['‹']"), true);
  assert.equal(workspaceSource.includes("data-[collapsed=true]:before:content-['›']"), true);
  assert.equal(sidebarToggleSource.includes("showIcon = true"), true);
  assert.equal(sidebarToggleSource.includes("showIcon ? ("), true);
  assert.equal(workspaceClientSource.includes('className="relative mr-6"'), true);
  assert.equal(workspaceClientSource.includes('className={`${shouldShowSidebarActions ? "mt-2" : ""} mr-6 flex h-8 w-auto'), true);
  assert.equal(workspaceClientSource.includes('className={`grid min-w-0 flex-1 gap-2'), true);
  assert.equal(workspaceSource.includes("border-b border-border-subtle pb-2"), false);
});

test("project sidebar toggle is hidden while workspace fullscreen is active", () => {
  assert.equal(workspaceSource.includes("{!isWorkspaceFullscreen ? ("), true);
  assert.equal(workspaceSource.includes("<ProjectSidebarToggleButton"), true);
  assert.equal(workspaceSource.includes('const collapsedFolderItemOffsetClass = isWorkspaceFullscreen ? "mx-0" : "mr-6 ml-0"'), true);
  assert.equal(workspaceSource.includes("group ${collapsedFolderItemOffsetClass} flex"), true);
});

test("project sidebar exposes DDL generation for the selected folder diagram", () => {
  assert.equal(workspaceClientSource.includes("DdlExportDialog"), true);
  assert.equal(workspaceClientSource.includes("isDdlExportDialogOpen"), true);
  assert.equal(workspaceClientSource.includes("ddlExportTables"), true);
  assert.equal(workspaceClientSource.includes("fetchDdlExportTables"), true);
  assert.equal(workspaceClientSource.includes("activeDiagram?.tables.map"), false);
  assert.equal(workspaceClientSource.includes("setIsDdlExportDialogOpen(true);\n\n                        if (ddlExportFolderId !== selectedFolder.id)"), false);
  assert.equal(workspaceClientSource.includes("setIsDdlExportDialogOpen(true);\n                          return;"), true);
  assert.equal(workspaceClientSource.includes("await fetchDdlExportTables(selectedFolder.id);\n                        setIsDdlExportDialogOpen(true);"), true);
  assert.equal(workspaceClientSource.includes('aria-label="현재 업무 DDL 생성"'), true);
  assert.equal(workspaceClientSource.includes("DDL 스크립트 생성"), true);
  assert.equal(workspaceClientSource.includes("disabled={selectedFolderTableCount === 0 || !selectedFolder || isDdlExportLoading}"), true);
  assert.equal(workspaceClientSource.includes("tables={ddlExportTables}"), true);
  assert.equal(workspaceClientSource.includes("selectedCanvasTableIds"), true);
  assert.equal(workspaceClientSource.includes("initialAppliedTableIds={initialDdlAppliedTableIds}"), true);
});

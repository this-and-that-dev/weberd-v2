import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const historyPageSource = readFileSync(new URL("../../app/projects/[projectId]/history/page.tsx", import.meta.url), "utf8");
const historyListSource = existsSync(new URL("./project-change-history-list.tsx", import.meta.url))
  ? readFileSync(new URL("./project-change-history-list.tsx", import.meta.url), "utf8")
  : "";
const historyFilterFormSource = existsSync(new URL("./project-change-history-filter-form.tsx", import.meta.url))
  ? readFileSync(new URL("./project-change-history-filter-form.tsx", import.meta.url), "utf8")
  : "";
const historyListSkeletonSource = existsSync(new URL("./project-change-history-list-skeleton.tsx", import.meta.url))
  ? readFileSync(new URL("./project-change-history-list-skeleton.tsx", import.meta.url), "utf8")
  : "";
const historyRouteSource = existsSync(new URL("../../app/api/projects/[projectId]/history/route.ts", import.meta.url))
  ? readFileSync(new URL("../../app/api/projects/[projectId]/history/route.ts", import.meta.url), "utf8")
  : "";
const historyLoadingSource = existsSync(new URL("../../app/projects/[projectId]/history/loading.tsx", import.meta.url))
  ? readFileSync(new URL("../../app/projects/[projectId]/history/loading.tsx", import.meta.url), "utf8")
  : "";
const recentChangesRouteSource = existsSync(new URL("../../app/api/projects/[projectId]/recent-changes/route.ts", import.meta.url))
  ? readFileSync(new URL("../../app/api/projects/[projectId]/recent-changes/route.ts", import.meta.url), "utf8")
  : "";
const historyPanelSource = readFileSync(new URL("./project-change-history-panel.tsx", import.meta.url), "utf8");
const platformActionsSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
const changeHistorySource = readFileSync(new URL("../../server/projects/change-history.ts", import.meta.url), "utf8");
const schemaSource = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8");
const migrationSource = existsSync(new URL("../../../prisma/migrations/20260522010000_project_change_move_resize_actions/migration.sql", import.meta.url))
  ? readFileSync(new URL("../../../prisma/migrations/20260522010000_project_change_move_resize_actions/migration.sql", import.meta.url), "utf8")
  : "";

test("project change history page appends more logs without replacing the current document", () => {
  assert.equal(historyPageSource.includes("ProjectChangeHistoryList"), true);
  assert.equal(historyPageSource.includes("buildNextHref(projectId, query, nextCursor)"), false);
  assert.equal(historyListSource.includes('"use client"'), true);
  assert.equal(historyListSource.includes("setItems((currentItems) => [...currentItems, ...payload.items])"), true);
  assert.equal(historyListSource.includes("fetch(`/api/projects/${encodeURIComponent(projectId)}/history?${params.toString()}`"), true);
  assert.equal(historyListSource.includes('type="button"'), true);
});

test("project change history page uses the same summary and detail presentation as the history panel", () => {
  assert.equal(historyListSource.includes("<Badge tone=\"slate\">{getTargetTypeLabel(log.targetType)}</Badge>"), false);
  assert.equal(historyListSource.includes("{actorText} · {formatDateTime(new Date(log.createdAt))} · {getTargetTypeLabel(log.targetType)} · {log.targetName}"), true);
  assert.equal(historyListSource.includes("<span className=\"whitespace-nowrap font-medium\">이전</span>"), true);
  assert.equal(historyListSource.includes("<span className=\"whitespace-nowrap font-medium text-text-secondary\">변경</span>"), true);
  assert.equal(historyListSource.includes("이전: {row.before}"), false);
  assert.equal(historyListSource.includes("이후: {row.after}"), false);
});

test("project change history panel refreshes recent logs whenever it opens", () => {
  const appShellSource = readFileSync(new URL("../../components/layout/app-shell.tsx", import.meta.url), "utf8");

  assert.equal(appShellSource.includes("currentChangeHistoryState.items.length > 0"), false);
  assert.equal(appShellSource.includes("const changeHistoryCacheTtlMs = 10_000;"), true);
  assert.equal(appShellSource.includes("hasFreshCachedHistory"), true);
  assert.equal(appShellSource.includes("loadedAt: Date.now()"), true);
  assert.equal(appShellSource.includes('cache: "no-store"'), true);
});

test("project change history API returns cursor based pages with the active filters", () => {
  assert.equal(historyRouteSource.includes("export async function GET"), true);
  assert.equal(historyRouteSource.includes("request.nextUrl.searchParams"), true);
  assert.equal(historyRouteSource.includes("cursor: searchParams.get(\"cursor\") ?? undefined"), true);
  assert.equal(historyRouteSource.includes("take: pageSize + 1"), true);
  assert.equal(historyRouteSource.includes("nextCursor"), true);
  assert.equal(historyRouteSource.includes("createdAt: log.createdAt.toISOString()"), true);
});

test("project change history filter form submits in place and shows skeleton only in the bottom list", () => {
  assert.equal(historyFilterFormSource.includes("action={`/projects/${projectId}/history`}"), true);
  assert.equal(historyFilterFormSource.includes('method="get"'), true);
  assert.equal(historyFilterFormSource.includes("onSubmit={onSubmit}"), true);
  assert.equal(historyFilterFormSource.includes("ProjectChangeHistoryListSkeleton"), false);
  assert.equal(historyListSource.includes("event.preventDefault()"), true);
  assert.equal(historyListSource.includes("<ProjectChangeHistoryFilterForm"), true);
  assert.equal(historyListSource.includes("{isFiltering ? (\n        <ProjectChangeHistoryListSkeleton />"), true);
  assert.equal(historyListSkeletonSource.includes('aria-busy="true"'), true);
});

test("project change history loading state omits skeleton blocks from filter controls", () => {
  assert.equal(historyLoadingSource.includes("프로젝트 변경 이력"), true);
  assert.equal(historyLoadingSource.includes("대상 종류"), true);
  assert.equal(historyLoadingSource.includes("업무 폴더 탐색 패널"), false);
  assert.equal(historyLoadingSource.includes("캔버스 도구"), false);
  assert.equal(historyLoadingSource.includes("bg-accent/40"), false);
  assert.equal(historyLoadingSource.includes("mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface-muted"), false);
  assert.equal(historyLoadingSource.includes("<ProjectChangeHistoryListSkeleton />"), true);
  assert.equal(historyLoadingSource.includes("적용"), true);
  assert.equal(historyLoadingSource.includes("초기화"), true);
});

test("project change history page omits dashboard navigation and exposes granular action filters", () => {
  assert.equal(historyPageSource.includes('href="/projects"'), false);
  assert.equal(schemaSource.includes("MOVE"), true);
  assert.equal(schemaSource.includes("RESIZE"), true);
  assert.equal(migrationSource.includes("ADD VALUE IF NOT EXISTS 'MOVE'"), true);
  assert.equal(migrationSource.includes("ADD VALUE IF NOT EXISTS 'RESIZE'"), true);
});

test("project change history page uses the same global header as other pages", () => {
  assert.equal(historyPageSource.includes("<AppShell feedbackContext={{ projectId }} user={user}>"), true);
  assert.equal(historyPageSource.includes("project={{"), false);
  assert.equal(historyPageSource.includes("changeHistory={"), false);
});

test("project change history panel shows recent logs including move and resize while keeping full history at the top", () => {
  const headerStart = historyPanelSource.indexOf('aria-label="최근 변경 이력"');
  const listStart = historyPanelSource.indexOf('className="min-h-0 flex-1 overflow-y-auto px-4 py-4"');
  const fullHistoryLink = historyPanelSource.indexOf("전체 이력 보기");

  assert.equal(historyPanelSource.includes("isLowSignalHistoryItem"), false);
  assert.equal(historyPanelSource.includes("const visibleItems = items.slice(0, 10);"), true);
  assert.equal(changeHistorySource.includes("notIn: [ProjectChangeActionType.MOVE, ProjectChangeActionType.RESIZE]"), false);
  assert.equal(recentChangesRouteSource.includes("listRecentProjectChangeLogs(projectId, user.id, 10)"), true);
  assert.equal(historyPanelSource.includes('className="ml-auto flex h-full w-[32rem]'), true);
  assert.equal(historyPanelSource.includes("flex min-w-0 flex-col gap-3"), true);
  assert.equal(historyPanelSource.includes("w-full items-center justify-center"), true);
  assert.equal(fullHistoryLink > headerStart && fullHistoryLink < listStart, true);
});

test("table placement logs use move and resize actions instead of generic update", () => {
  assert.equal(platformActionsSource.includes("ProjectChangeActionType.MOVE"), true);
  assert.equal(platformActionsSource.includes("ProjectChangeActionType.RESIZE"), true);
  assert.equal(platformActionsSource.includes("getTablePlacementChangeActionType"), true);
  assert.equal(platformActionsSource.includes("getTablePlacementChangeSummary"), true);
});

test("relationship route changes are logged as move actions", () => {
  const routeActionStart = platformActionsSource.indexOf("export async function updateRelationshipRouteAction");
  const importActionStart = platformActionsSource.indexOf("export async function importErdFileAction");
  const routeActionSource = platformActionsSource.slice(routeActionStart, importActionStart);

  assert.equal(routeActionSource.includes("actionType: ProjectChangeActionType.MOVE"), true);
  assert.equal(routeActionSource.includes('targetKind: "관계"'), true);
  assert.equal(routeActionSource.includes('action: "위치 이동"'), true);
  assert.equal(routeActionSource.includes("actionType: ProjectChangeActionType.UPDATE"), false);
});

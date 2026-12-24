import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const sharePageSource = readFileSync(new URL("../../app/share/[shareToken]/page.tsx", import.meta.url), "utf8");
const shareApiSource = readFileSync(new URL("../../app/api/share/[shareToken]/folders/[folderId]/erd/route.ts", import.meta.url), "utf8");
const shareTableDetailApiSource = readFileSync(new URL("../../app/api/share/[shareToken]/tables/[tableId]/detail/route.ts", import.meta.url), "utf8");
const detailDataSource = readFileSync(new URL("../../server/projects/detail-page-data.ts", import.meta.url), "utf8");
const queriesSource = readFileSync(new URL("../../server/projects/queries.ts", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");
const headerSource = readFileSync(new URL("./project-header.tsx", import.meta.url), "utf8");
const switcherSource = readFileSync(new URL("./project-switcher.tsx", import.meta.url), "utf8");
const canvasControllerSource = readFileSync(new URL("./canvas-zoom-controller.tsx", import.meta.url), "utf8");
const diagramCanvasSource = readFileSync(new URL("./diagram-canvas.tsx", import.meta.url), "utf8");

test("public share page uses share token without authenticated project actions", () => {
  assert.equal(sharePageSource.includes("getSharedProjectDetailPageData"), true);
  assert.equal(sharePageSource.includes("@/server/actions/platform"), false);
  assert.equal(sharePageSource.includes("unavailableSharedProjectMutationAction"), true);
  assert.equal(sharePageSource.includes("requireUser"), false);
  assert.equal(sharePageSource.includes("ProjectShareButton"), false);
  assert.equal(sharePageSource.includes("changeHistory="), false);
  assert.equal(sharePageSource.includes("ProjectShareButton"), false);
  assert.equal(sharePageSource.includes("canEdit={false}"), true);
  assert.equal(sharePageSource.includes('erdApiPath={`/api/share/${shareToken}/folders`}'), true);
  assert.equal(sharePageSource.includes('tableDetailApiPath={`/api/share/${shareToken}/tables`}'), true);
  assert.equal(sharePageSource.includes('selectionBasePath={`/share/${shareToken}`}'), true);
  assert.equal(sharePageSource.includes("공유 링크에 접근할 수 없습니다."), true);
});

test("public share page redirects logged-in project editors to project detail", () => {
  assert.equal(sharePageSource.includes('import { redirect } from "next/navigation";'), true);
  assert.equal(sharePageSource.includes('import { getCurrentSession } from "@/server/auth/session";'), true);
  assert.equal(sharePageSource.includes("getProjectMembership"), true);
  assert.equal(sharePageSource.includes("canEditProjectData"), true);
  assert.equal(sharePageSource.includes("if (session?.user?.id)"), true);
  assert.equal(sharePageSource.includes("if (membership && canEditProjectData(membership.role))"), true);
  assert.equal(sharePageSource.includes("redirect(buildSharedProjectMemberRedirectPath(project.id, query));"), true);
  assert.equal(sharePageSource.includes("function buildSharedProjectMemberRedirectPath"), true);
  assert.equal(sharePageSource.includes('return `/projects/${projectId}${params.toString() ? `?${params.toString()}` : ""}`;'), true);
});

test("public share page keeps project detail header shape without home or project switching", () => {
  assert.equal(sharePageSource.includes("AppShell"), true);
  assert.equal(sharePageSource.includes("showUserMenu={false}"), true);
  assert.equal(sharePageSource.includes("<ProjectHeader"), true);
  assert.equal(sharePageSource.includes("showHomeButton={false}"), true);
  assert.equal(sharePageSource.includes("isProjectSelectionEnabled={false}"), true);
  assert.equal(headerSource.includes("showHomeButton?: boolean;"), true);
  assert.equal(headerSource.includes("isProjectSelectionEnabled?: boolean;"), true);
  assert.equal(switcherSource.includes("isSelectionEnabled?: boolean;"), true);
  assert.equal(switcherSource.includes("aria-label=\"현재 공유 프로젝트\""), true);
});

test("public share workspace hides DDL while allowing local-only table resize", () => {
  assert.equal(sharePageSource.includes("enableDdlExport={false}"), true);
  assert.equal(sharePageSource.includes("canResizeTables={true}"), true);
  assert.equal(workspaceSource.includes("enableDdlExport?: boolean;"), true);
  assert.equal(workspaceSource.includes("canResizeTables?: boolean;"), true);
  assert.equal(workspaceSource.includes("const shouldShowSidebarActions = canEdit || enableDdlExport;"), true);
  assert.equal(workspaceSource.includes("{shouldShowSidebarActions ? ("), true);
  assert.equal(workspaceSource.includes("{enableDdlExport ? ("), true);
  assert.equal(canvasControllerSource.includes("canResizeTables?: boolean;"), true);
  assert.equal(diagramCanvasSource.includes("canResizeTables?: boolean;"), true);
  assert.equal(diagramCanvasSource.includes("if (!diagram || !canEdit) {\n      return;\n    }"), true);
});

test("shared project queries require enabled share token and expose no member emails", () => {
  assert.equal(detailDataSource.includes("export async function getSharedProjectDetailPageData"), true);
  assert.equal(queriesSource.includes("export async function getSharedProjectOverview"), true);
  assert.equal(queriesSource.includes("export async function getSharedFolderErd"), true);
  assert.equal(queriesSource.includes("export async function getSharedProjectTableDetail"), true);
  assert.equal(queriesSource.includes("shareToken,"), true);
  assert.equal(queriesSource.includes("isShareEnabled: true"), true);
  const sharedOverviewSource = queriesSource.slice(
    queriesSource.indexOf("export async function getSharedProjectOverview"),
    queriesSource.indexOf("export async function getProjectShellForUser"),
  );
  const sharedFolderSource = queriesSource.slice(
    queriesSource.indexOf("export async function getSharedFolderErd"),
    queriesSource.indexOf("export async function getFolderForUser"),
  );
  const sharedTableDetailSource = queriesSource.slice(
    queriesSource.indexOf("export async function getSharedProjectTableDetail"),
    queriesSource.indexOf("export async function getSharedFolderErdVersion"),
  );

  assert.equal(sharedOverviewSource.includes("emailEncrypted"), false);
  assert.equal(sharedOverviewSource.includes("members: []"), true);
  assert.equal(sharedOverviewSource.includes("changeLogs"), false);
  assert.equal(sharedFolderSource.includes("emailEncrypted"), false);
  assert.equal(sharedFolderSource.includes("changeLogs"), false);
  assert.equal(sharedTableDetailSource.includes("projectId: project.id"), true);
  assert.equal(sharedTableDetailSource.includes("project: {"), false);
});

test("public share folder API is read-only and uses public token path", () => {
  assert.equal(shareApiSource.includes("getSharedFolderErd"), true);
  assert.equal(shareApiSource.includes("requireUser"), false);
  assert.equal(shareApiSource.includes("NextResponse.json"), true);
  assert.equal(shareTableDetailApiSource.includes("getSharedProjectTableDetail"), true);
  assert.equal(shareTableDetailApiSource.includes("requireUser"), false);
  assert.equal(shareTableDetailApiSource.includes("NextResponse.json"), true);
});

test("project workspace can use a public ERD API path", () => {
  assert.equal(workspaceSource.includes("erdApiPath?: string;"), true);
  assert.equal(workspaceSource.includes("tableDetailApiPath?: string;"), true);
  assert.equal(workspaceSource.includes("selectionBasePath?: string;"), true);
  assert.equal(workspaceSource.includes("const folderErdApiPath = erdApiPath ??"), true);
  assert.equal(workspaceSource.includes("const projectTableDetailApiPath = tableDetailApiPath ??"), true);
  assert.equal(workspaceSource.includes("buildProjectSelectionUrl(selectionBasePath ?? `/projects/${projectId}`"), true);
  assert.equal(workspaceSource.includes("${folderErdApiPath}/${encodeURIComponent(selectedFolder.id)}/erd"), true);
});

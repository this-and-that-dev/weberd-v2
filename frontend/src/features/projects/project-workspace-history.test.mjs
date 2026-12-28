import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");
const tableDetailDebugSource = readFileSync(new URL("./project-table-detail-debug.ts", import.meta.url), "utf8");
const tableLoadingSource = readFileSync(new URL("./project-loading-states.tsx", import.meta.url), "utf8");
const tableManagementLayerSource = readFileSync(new URL("./table-management-layer.tsx", import.meta.url), "utf8");
const tableManagementPanelSource = readFileSync(new URL("../table-management/table-management-panel.tsx", import.meta.url), "utf8");
const projectPageSource = readFileSync(new URL("../../app/projects/[projectId]/page.tsx", import.meta.url), "utf8");
const platformActionsSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
const projectFolderErdRouteSource = readFileSync(
  new URL("../../app/api/projects/[projectId]/folders/[folderId]/erd/route.ts", import.meta.url),
  "utf8",
);
const sharedFolderErdRouteSource = readFileSync(
  new URL("../../app/api/share/[shareToken]/folders/[folderId]/erd/route.ts", import.meta.url),
  "utf8",
);

test("folder selection is stored locally without changing the project URL", () => {
  assert.equal(workspaceSource.includes('type ProjectSelectionHistoryMode = "none" | "push"'), true);
  assert.equal(workspaceSource.includes("function updateSelection(nextSelection: ProjectSelectionState, historyMode: ProjectSelectionHistoryMode = \"none\")"), true);
  assert.equal(workspaceSource.includes("getProjectSelectionStorageKey"), true);
  assert.equal(workspaceSource.includes("readStoredProjectSelection(projectId)"), true);
  assert.equal(workspaceSource.includes("writeStoredProjectSelection(projectId, nextSelection)"), true);
  assert.equal(workspaceSource.includes('onSelectFolder={(folderId) => updateSelection({ folderId }, "none")}'), true);
  assert.equal(workspaceSource.includes('onSelectCollapsedFolder={(folderId) => updateSelection({ folderId }, "none")}'), true);
  assert.equal(workspaceSource.includes('onSelectTable={openProjectTableDetailsFromList}'), true);
  assert.equal(workspaceSource.includes('onSelectTable={(folderId, tableId) => updateSelection({ folderId, tableId }, "none")}'), false);
  assert.equal(workspaceSource.includes('window.history.replaceState(null, "", nextUrl)'), false);
});

test("stored folder selection is restored after mount to avoid hydration mismatch", () => {
  const initialStateStart = workspaceSource.indexOf("const [selection, setSelection] = useState<ProjectSelectionState>(() =>");
  const initialStateEnd = workspaceSource.indexOf("const [isCreateFolderPanelOpen", initialStateStart);
  const initialStateSource = workspaceSource.slice(initialStateStart, initialStateEnd);

  assert.equal(initialStateSource.includes("readStoredProjectSelection(projectId)"), false);
  assert.equal(initialStateSource.includes("getInitialProjectSelectionFromQuery(initialQuery)"), true);
  assert.equal(workspaceSource.includes("restoreInitialStoredSelection"), true);
  assert.equal(workspaceSource.includes("stripProjectTableDetailSelection(storedSelection)"), true);
  assert.equal(workspaceSource.includes("consumeProjectListEntry(window.localStorage, projectId)"), true);
});

test("project workspace keeps a stable instance when folder or table query changes", () => {
  assert.equal(projectPageSource.includes("const workspaceStateKey = ["), true);
  assert.equal(projectPageSource.includes("query.folderId ?? \"\""), false);
  assert.equal(projectPageSource.includes("query.tableId ?? \"\""), false);
  assert.equal(projectPageSource.includes("folders.length"), true);
  assert.equal(projectPageSource.includes("key={workspaceStateKey}"), true);
  assert.equal(workspaceSource.includes("getInitialProjectSelectionFromQuery(initialQuery)"), true);
  assert.equal(workspaceSource.includes("syncSelectionFromInitialQuery"), true);
});

test("folder creation updates the workspace list and selected folder from the server action result", () => {
  assert.equal(workspaceSource.includes("async function handleCreateFolderAction(formData: FormData)"), true);
  assert.equal(workspaceSource.includes("const createdFolder = await createFolderAction(formData);"), true);
  assert.equal(workspaceSource.includes("setProjectFolders((currentFolders) => sortProjectFoldersByName([...currentFolders, createdFolder]));"), true);
  assert.equal(workspaceSource.includes('updateSelection({ folderId: createdFolder.id }, "none");'), true);
  assert.equal(workspaceSource.includes("setIsCreateFolderPanelOpen(false);"), true);
  assert.equal(workspaceSource.includes("action={handleCreateFolderAction}"), true);
});

test("folder create action returns the new folder shell instead of relying on a redirect to refresh the workspace", () => {
  const createFolderActionSource = platformActionsSource.slice(
    platformActionsSource.indexOf("export async function createFolderAction"),
    platformActionsSource.indexOf("export async function updateFolderAction"),
  );

  assert.equal(createFolderActionSource.includes("return toCreatedProjectFolderShell"), true);
  assert.equal(createFolderActionSource.includes("redirect(`/projects/${parsed.data.projectId}?folderId=${folder.id}`);"), false);
});

test("project create action revalidates project entry pages before redirecting to the new project", () => {
  const createProjectActionSource = platformActionsSource.slice(
    platformActionsSource.indexOf("export async function createProjectAction"),
    platformActionsSource.indexOf("export async function updateProjectAction"),
  );

  assert.equal(createProjectActionSource.includes('revalidatePath("/")'), true);
  assert.equal(createProjectActionSource.includes('revalidatePath("/projects")'), true);
  assert.equal(createProjectActionSource.includes('revalidatePath("/dashboard")'), true);
});

test("table detail opening is restored locally without pushing browser history", () => {
  assert.equal(workspaceSource.includes("isTableDetailsOpen: true"), true);
  assert.equal(workspaceSource.includes('}, "none")'), true);
  assert.equal(workspaceSource.includes("writeStoredProjectSelection(projectId, nextSelection)"), true);
});

test("canvas column double click opens the column details with a shareable URL state", () => {
  const canvasSelectTableSource = workspaceSource.slice(
    workspaceSource.indexOf("onSelectTable={"),
    workspaceSource.indexOf("arrangeDiagramAction=", workspaceSource.indexOf("onSelectTable={")),
  );

  assert.equal(canvasSelectTableSource.includes("columnId: details?.columnId"), true);
  assert.equal(canvasSelectTableSource.includes("tab: details?.tab"), true);
  assert.equal(canvasSelectTableSource.includes("const historyMode ="), true);
  assert.equal(canvasSelectTableSource.includes('details?.tab || details?.columnId || details?.relationshipId ? "push" : "none"'), true);
  assert.equal(canvasSelectTableSource.includes("}, historyMode);"), true);
  assert.equal(workspaceSource.includes("function buildProjectSelectionUrl"), true);
  assert.equal(workspaceSource.includes('params.set("columnId", selection.columnId);'), true);
});

test("sidebar and search table selection selects the table on the canvas without opening details", () => {
  const openTableDetailsSource = workspaceSource.slice(
    workspaceSource.indexOf("function openProjectTableDetailsFromList"),
    workspaceSource.indexOf("async function handleCreateFolderAction"),
  );

  assert.equal(openTableDetailsSource.includes("folderId"), true);
  assert.equal(openTableDetailsSource.includes("tableId"), true);
  assert.equal(openTableDetailsSource.includes("isTableDetailsOpen: false"), true);
  assert.equal(openTableDetailsSource.includes('updateSelection({ folderId, isTableDetailsOpen: false, tableId }, "none")'), true);
  assert.equal(workspaceSource.includes("onSelectTable={openProjectTableDetailsFromList}"), true);
});

test("table management layer shows a loading panel while selected table details are preparing", () => {
  assert.equal(workspaceSource.includes("const isTableManagementLoading ="), true);
  assert.equal(workspaceSource.includes("const TABLE_DETAIL_LOADING_DELAY_MS = 180"), true);
  assert.equal(workspaceSource.includes("const [shouldShowTableManagementLoading, setShouldShowTableManagementLoading]"), true);
  assert.equal(workspaceSource.includes("const selectedTableIdExistsInSelectedFolder ="), true);
  assert.equal(workspaceSource.includes("selection.isTableDetailsOpen"), true);
  assert.equal(workspaceSource.includes("!selectedTableManagementData"), true);
  assert.equal(workspaceSource.includes("selectedTableIdExistsInSelectedFolder"), true);
  assert.equal(workspaceSource.includes("const loadingDelayMs = isTableManagementLoading ? TABLE_DETAIL_LOADING_DELAY_MS : 0"), true);
  assert.equal(workspaceSource.includes("window.setTimeout(() => {"), true);
  assert.equal(workspaceSource.includes("setShouldShowTableManagementLoading(isTableManagementLoading);"), true);
  assert.equal(workspaceSource.includes("window.clearTimeout(timeoutId);"), true);
  assert.equal(workspaceSource.includes("isTableManagementLoading={shouldShowTableManagementLoading}"), true);
  assert.equal(workspaceSource.includes("isTableManagementLoading={isTableManagementLoading}"), false);
  assert.equal(workspaceSource.includes("isTableManagementLoading={false}"), false);
  assert.equal(workspaceSource.includes("selectedTable?.isDetailLoaded"), true);
  assert.equal(workspaceSource.includes("fetchTableDetail(selectedTableId"), true);
  assert.equal(workspaceSource.includes("logProjectTableDetailDebug"), true);
  assert.equal(workspaceSource.includes("workspace.tableDetailFetch.start"), true);
  assert.equal(workspaceSource.includes("workspace.tableDetailState"), true);
  assert.equal(workspaceSource.includes("workspace.canvasSelectTable"), true);
});

test("table management loading frame matches the final panel frame to avoid visible re-open flicker", () => {
  assert.equal(tableManagementLayerSource.includes("return <TableManagementLayerSkeleton />;"), true);
  assert.equal(tableManagementPanelSource.includes('className="fixed inset-0 z-50"'), true);
  assert.equal(tableManagementPanelSource.includes('className="absolute inset-0 cursor-default bg-slate-950/10"'), true);
  assert.equal(
    tableManagementPanelSource.includes("h-[min(820px,calc(100vh-32px))] w-[min(1040px,calc(100vw-32px))]"),
    true,
  );
  assert.equal(tableManagementLayerSource.includes("key={table.id}"), true);
  assert.equal(tableLoadingSource.includes('className="fixed inset-0 z-50"'), true);
  assert.equal(tableLoadingSource.includes('className="absolute inset-0 cursor-default bg-slate-950/10"'), true);
  assert.equal(
    tableLoadingSource.includes("h-[min(820px,calc(100vh-32px))] w-[min(1040px,calc(100vw-32px))]"),
    true,
  );
  assert.equal(tableLoadingSource.includes("max-w-3xl"), false);
  assert.equal(tableLoadingSource.includes("z-40"), false);
});

test("table detail debug logging only uses console output", () => {
  assert.equal(tableDetailDebugSource.includes("console.info"), true);
  assert.equal(tableDetailDebugSource.includes("window.alert"), false);
  assert.equal(tableDetailDebugSource.includes('"alert"'), false);
});

test("table detail selection does not revalidate the ERD when the folder stays the same", () => {
  const updateSelectionSource = workspaceSource.slice(
    workspaceSource.indexOf("function commitSelectionUpdate"),
    workspaceSource.indexOf("async function handleCreateFolderAction"),
  );

  assert.equal(updateSelectionSource.includes("const shouldRevalidateFolderErd ="), true);
  assert.equal(updateSelectionSource.includes("? isChangingFolder"), true);
  assert.equal(updateSelectionSource.includes("&& nextFolder.isErdLoaded !== false"), true);
  assert.equal(updateSelectionSource.includes("if (shouldRevalidateFolderErd && nextFolder)"), true);
  assert.equal(updateSelectionSource.includes("if (nextFolder && nextFolder.isErdLoaded !== false)"), false);
});

test("folder ERD refresh preserves already loaded table details to avoid reopening the panel", () => {
  assert.equal(workspaceSource.includes("function replaceProjectFolderPreservingTableDetails"), true);
  assert.equal(workspaceSource.includes("replaceProjectFolderPreservingTableDetails(currentFolders, loadedFolder)"), true);
  assert.equal(workspaceSource.includes("isDetailLoaded: true"), true);
});

test("table information saves update the cached detail payload", () => {
  assert.equal(workspaceSource.includes("function updateProjectTableDetails("), true);
  assert.equal(workspaceSource.includes("onTableDetailsChange={updateProjectTableDetails}"), true);
  assert.equal(tableManagementLayerSource.includes("onTableChanged?: (tableDetails: TableManagementTableDetails) => void;"), true);
  assert.equal(tableManagementPanelSource.includes("onTableChanged?.(nextTableDetails);"), true);
  assert.equal(tableManagementPanelSource.includes("onTableSaved(nextTableDetails);"), true);
});

test("diagram reload callback keeps a stable hook dependency shape for table management layers", () => {
  assert.equal(workspaceSource.includes("const reloadSelectedFolderDiagram = useCallback(async () => {"), true);
  assert.equal(workspaceSource.includes("}, [fetchFolderErd, selectedFolder]);"), true);
});

test("loaded folder selection revalidates ERD with conditional requests", () => {
  assert.equal(workspaceSource.includes("If-None-Match"), true);
  assert.equal(workspaceSource.includes("response.status === 304"), true);
  assert.equal(workspaceSource.includes("response.headers.get(\"ETag\")"), true);
  assert.equal(workspaceSource.includes("revalidateSelectedFolderErd"), true);
});

test("unloaded folder ERD fetch avoids conditional requests and cannot keep loading forever on 304", () => {
  assert.equal(
    workspaceSource.includes("headers: selectedFolder.erdVersion && selectedFolder.isErdLoaded !== false"),
    true,
  );
  assert.equal(
    workspaceSource.includes("if (!loadedFolder) {\n          finishCanvasLoading();\n          return;\n        }"),
    true,
  );
  assert.equal(
    workspaceSource.includes("setProjectFolders((currentFolders) =>\n          replaceProjectFolderPreservingTableDetails(currentFolders, loadedFolder),\n        );\n        finishCanvasLoading();"),
    true,
  );
});

test("folder ERD API returns 304 when the ERD version did not change", () => {
  assert.equal(projectFolderErdRouteSource.includes("getFolderErdVersionAndAccessForUser"), true);
  assert.equal(projectFolderErdRouteSource.includes("If-None-Match"), true);
  assert.equal(projectFolderErdRouteSource.includes("ETag"), true);
  assert.equal(projectFolderErdRouteSource.includes("status: 304"), true);
});

test("shared folder ERD API also supports conditional ERD refresh", () => {
  assert.equal(sharedFolderErdRouteSource.includes("getSharedFolderErdVersion"), true);
  assert.equal(sharedFolderErdRouteSource.includes("If-None-Match"), true);
  assert.equal(sharedFolderErdRouteSource.includes("ETag"), true);
  assert.equal(sharedFolderErdRouteSource.includes("status: 304"), true);
});

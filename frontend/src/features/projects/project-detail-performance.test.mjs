import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const queriesSource = readFileSync(new URL("../../server/projects/queries.ts", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");
const diagramCanvasSource = readFileSync(new URL("./diagram-canvas.tsx", import.meta.url), "utf8");
const detailPageDataSource = readFileSync(new URL("../../server/projects/detail-page-data.ts", import.meta.url), "utf8");
const projectPageSource = readFileSync(new URL("../../app/projects/[projectId]/page.tsx", import.meta.url), "utf8");
const projectFolderErdRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/folders/[folderId]/erd/route.ts", import.meta.url), "utf8");
const projectFolderDdlDataRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/folders/[folderId]/ddl-data/route.ts", import.meta.url), "utf8");
const projectTableDetailRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/tables/[tableId]/detail/route.ts", import.meta.url), "utf8");
const sharePageSource = readFileSync(new URL("../../app/share/[shareToken]/page.tsx", import.meta.url), "utf8");

test("project overview shell does not preload column rows for every folder", () => {
  const projectOverviewSource = queriesSource.slice(
    queriesSource.indexOf("export async function getProjectOverviewForUser"),
    queriesSource.indexOf("export async function getFolderErdVersionForUser"),
  );
  const sharedOverviewSource = queriesSource.slice(
    queriesSource.indexOf("export async function getSharedProjectOverview"),
    queriesSource.indexOf("export async function getProjectShellForUser"),
  );

  assert.equal(projectOverviewSource.includes("columns: {"), false);
  assert.equal(sharedOverviewSource.includes("columns: {"), false);
  assert.equal(projectOverviewSource.includes("_count: {\n                    select: {\n                      columns: true,"), true);
  assert.equal(sharedOverviewSource.includes("_count: {\n                    select: {\n                      columns: true,"), true);
});

test("project workspace searches through a dedicated API instead of scanning all loaded columns", () => {
  assert.equal(workspaceSource.includes("searchApiPath?: string;"), true);
  assert.equal(workspaceSource.includes("const projectSearchApiPath = searchApiPath ??"), true);
  assert.equal(workspaceSource.includes("fetch(`${projectSearchApiPath}?query=${encodeURIComponent(normalizedSearchKeyword)}`"), true);
  assert.equal(workspaceSource.includes("table.columns.forEach((column) =>"), false);
  assert.equal(projectPageSource.includes("searchApiPath={`/api/projects/${project.id}/search`}"), true);
  assert.equal(sharePageSource.includes("searchApiPath={`/api/share/${shareToken}/search`}"), true);
});

test("folder ERD payload omits repeated relationship labels and hydrates them on the client", () => {
  const folderErdSource = queriesSource.slice(
    queriesSource.indexOf("export async function getFolderErdForUser"),
    queriesSource.indexOf("export async function getProjectTableDetailForUser"),
  );
  const sharedFolderErdSource = queriesSource.slice(
    queriesSource.indexOf("export async function getSharedFolderErd"),
    queriesSource.indexOf("export async function getSharedProjectTableDetail"),
  );

  assert.equal(folderErdSource.includes("foreignKeyTable: {"), false);
  assert.equal(folderErdSource.includes("referencedColumn: {"), false);
  assert.equal(sharedFolderErdSource.includes("foreignKeyTable: {"), false);
  assert.equal(sharedFolderErdSource.includes("referencedColumn: {"), false);
  assert.equal(workspaceSource.includes("function normalizeLoadedDiagram"), true);
  assert.equal(workspaceSource.includes("const tablesById = new Map"), true);
});

test("folder ERD payload omits table detail and DDL-only fields", () => {
  const folderErdSource = queriesSource.slice(
    queriesSource.indexOf("export async function getFolderErdForUser"),
    queriesSource.indexOf("export async function getProjectTableDetailForUser"),
  );
  const sharedFolderErdSource = queriesSource.slice(
    queriesSource.indexOf("export async function getSharedFolderErd"),
    queriesSource.indexOf("export async function getSharedProjectTableDetail"),
  );

  for (const source of [folderErdSource, sharedFolderErdSource]) {
    assert.equal(source.includes("secondaryName: true"), false);
    assert.equal(source.includes("description: true"), false);
    assert.equal(source.includes("defaultValue: true"), false);
    assert.equal(source.includes("isUnique: true"), false);
    assert.equal(source.includes("isIndexed: true"), false);
    assert.equal(source.includes("constraints: {"), false);
    assert.equal(source.includes("clickhouseOrderByKeys: {"), false);
  }

  assert.equal(workspaceSource.includes("fetchTableDetail("), true);
  assert.equal(workspaceSource.includes("tableDetailApiPath"), true);
});

test("table detail API includes ClickHouse order keys and constraints for the management panel", () => {
  assert.equal(projectTableDetailRouteSource.includes("getProjectTableDetailForUser"), true);
  assert.equal(queriesSource.includes("export async function getProjectTableDetailForUser"), true);

  const tableDetailSource = queriesSource.slice(
    queriesSource.indexOf("export async function getProjectTableDetailForUser"),
    queriesSource.indexOf("export async function getFolderDdlExportTablesForUser"),
  );

  assert.equal(tableDetailSource.includes("defaultValue: true"), true);
  assert.equal(tableDetailSource.includes("description: true"), true);
  assert.equal(tableDetailSource.includes("constraints: {"), true);
  assert.equal(tableDetailSource.includes("clickhouseOrderByKeys: {"), true);
  assert.equal(tableDetailSource.includes("dbmsAttributes: {"), true);
  assert.equal(tableDetailSource.includes("isUnique: true"), true);
  assert.equal(tableDetailSource.includes("isIndexed: true"), true);
});

test("folder DDL data API loads export-only fields on demand", () => {
  assert.equal(projectFolderDdlDataRouteSource.includes("getFolderDdlExportTablesForUser"), true);
  assert.equal(queriesSource.includes("export async function getFolderDdlExportTablesForUser"), true);

  const ddlDataSource = queriesSource.slice(
    queriesSource.indexOf("export async function getFolderDdlExportTablesForUser"),
    queriesSource.indexOf("export async function getSharedFolderErd"),
  );

  assert.equal(ddlDataSource.includes("defaultValue: true"), true);
  assert.equal(ddlDataSource.includes("description: true"), true);
  assert.equal(ddlDataSource.includes("clickhouseOrderByKeys: {"), true);
  assert.equal(ddlDataSource.includes("dbmsAttributes: {"), true);
  assert.equal(ddlDataSource.includes("clickhouseAttributes: column.dbmsAttributes.map"), true);
  assert.equal(ddlDataSource.includes("isPrimaryKey: true"), true);
});

test("diagram canvas paints tables before relationship paths after a folder switch", () => {
  const diagramExtentSource = diagramCanvasSource.slice(
    diagramCanvasSource.indexOf("const diagramExtent = useMemo"),
    diagramCanvasSource.indexOf("useEffect(() => {\n    const canvas = canvasViewportElement", diagramCanvasSource.indexOf("const diagramExtent = useMemo")),
  );

  assert.equal(diagramCanvasSource.includes("const [relationshipRenderDiagramId, setRelationshipRenderDiagramId] = useState<string | null>(null);"), true);
  assert.equal(diagramCanvasSource.includes("const shouldRenderRelationships = Boolean(visibleDiagram?.id && relationshipRenderDiagramId === visibleDiagram.id);"), true);
  assert.equal(diagramCanvasSource.includes("window.requestAnimationFrame(() => {"), true);
  assert.equal(diagramCanvasSource.includes("setRelationshipRenderDiagramId(visibleDiagram.id);"), true);
  assert.equal(diagramCanvasSource.includes("const relationshipRenderCandidates = shouldRenderRelationships ? canvasDiagram.relationships : [];"), true);
  assert.equal(diagramCanvasSource.includes(": relationshipRenderCandidates;\n  const selectedRelationshipRouteOverlay ="), true);
  assert.equal(diagramExtentSource.includes("visibleDiagram?.relationships.flatMap"), false);
  assert.equal(diagramExtentSource.includes("const relationshipExtentCandidates = shouldRenderRelationships ? visibleDiagram?.relationships ?? [] : [];"), true);
});

test("table management data only maps relationships connected to the selected table", () => {
  const tableManagementSource = workspaceSource.slice(
    workspaceSource.indexOf("function toTableManagementData"),
    workspaceSource.indexOf("function getTableManagementColumnKey"),
  );

  assert.equal(tableManagementSource.includes("const connectedRelationships = diagram.relationships.filter"), true);
  assert.equal(tableManagementSource.includes("relationship.foreignKeyTableId === table.id"), true);
  assert.equal(tableManagementSource.includes("relationship.referencedTableId === table.id"), true);
  assert.equal(tableManagementSource.includes("relationships: connectedRelationships.map"), true);
  assert.equal(tableManagementSource.includes("relationships: diagram.relationships.map"), false);
});

test("table management data tolerates slim preloaded table payloads", () => {
  const tableManagementSource = workspaceSource.slice(
    workspaceSource.indexOf("function toTableManagementData"),
    workspaceSource.indexOf("function getTableManagementColumnKey"),
  );

  assert.equal(tableManagementSource.includes("const tableConstraints = table.constraints ?? [];"), true);
  assert.equal(tableManagementSource.includes("const tableClickHouseOrderByKeys = table.clickhouseOrderByKeys ?? [];"), true);
  assert.equal(tableManagementSource.includes("clickhouseOrderByKeys: tableClickHouseOrderByKeys.map"), true);
  assert.equal(tableManagementSource.includes("constraints: tableConstraints.map"), true);
});

test("project column updates tolerate PostgreSQL slim table payloads without constraints", () => {
  const updateColumnsSource = workspaceSource.slice(
    workspaceSource.indexOf("function updateProjectTableColumns"),
    workspaceSource.indexOf("function updateProjectTableConstraints"),
  );

  assert.equal(updateColumnsSource.includes("const tableConstraints = table.constraints ?? [];"), true);
  assert.equal(updateColumnsSource.includes("constraints: tableConstraints.map"), true);
});

test("project column updates keep ClickHouse DBMS attributes in local table state", () => {
  const updateColumnsSource = workspaceSource.slice(
    workspaceSource.indexOf("function updateProjectTableColumns"),
    workspaceSource.indexOf("function updateProjectTableConstraints"),
  );
  const toProjectColumnSource = workspaceSource.slice(
    workspaceSource.indexOf("function toProjectColumnFromTableManagementColumn"),
    workspaceSource.indexOf("function updateRelationshipColumnNames"),
  );

  assert.equal(updateColumnsSource.includes("toProjectColumnFromTableManagementColumn(column, table)"), true);
  assert.equal(toProjectColumnSource.includes("dbmsAttributes: column.dbmsAttributes"), true);
});

test("project constraint updates also refresh column key flags for reopened table details", () => {
  const updateConstraintsSource = workspaceSource.slice(
    workspaceSource.indexOf("function updateProjectTableConstraints"),
    workspaceSource.indexOf("async function revalidateSelectedFolderErd"),
  );

  assert.equal(updateConstraintsSource.includes("const constraintColumnFlags = getConstraintColumnFlags(constraints);"), true);
  assert.equal(updateConstraintsSource.includes("columns: table.columns.map((column) => updateProjectColumnKeyFlags(column, constraintColumnFlags))"), true);
  assert.equal(workspaceSource.includes("function getConstraintColumnFlags("), true);
  assert.equal(workspaceSource.includes("function updateProjectColumnKeyFlags("), true);
});

test("project column updates tolerate ClickHouse slim table payloads without order keys", () => {
  const updateColumnsSource = workspaceSource.slice(
    workspaceSource.indexOf("function updateProjectTableColumns"),
    workspaceSource.indexOf("function updateProjectTableConstraints"),
  );

  assert.equal(updateColumnsSource.includes("const tableClickHouseOrderByKeys = table.clickhouseOrderByKeys ?? [];"), true);
  assert.equal(updateColumnsSource.includes("clickhouseOrderByColumnIds !== undefined"), true);
  assert.equal(updateColumnsSource.includes(": tableClickHouseOrderByKeys"), true);
});

test("small selected folders are preloaded with ERD data in the first project response", () => {
  assert.equal(detailPageDataSource.includes("SMALL_FOLDER_EAGER_TABLE_LIMIT"), true);
  assert.equal(detailPageDataSource.includes("SMALL_FOLDER_EAGER_COLUMN_LIMIT"), true);
  assert.equal(detailPageDataSource.includes("SMALL_FOLDER_EAGER_RELATIONSHIP_LIMIT"), true);
  assert.equal(detailPageDataSource.includes("function shouldEagerLoadFolderErd"), true);
  assert.equal(detailPageDataSource.includes("async function preloadSmallSelectedFolderErd"), true);
  assert.equal(detailPageDataSource.includes("getFolderErdForUser(projectId, selectedFolder.id, userId)"), true);
  assert.equal(detailPageDataSource.includes("const folders = await preloadSmallSelectedFolderErd({"), true);
});

test("project latest timestamp tolerates slim ERD payloads without column updatedAt", () => {
  const latestUpdatedSource = detailPageDataSource.slice(
    detailPageDataSource.indexOf("function getProjectLatestUpdatedAt"),
    detailPageDataSource.indexOf("function toPlaceholderColumn"),
  );

  assert.equal(latestUpdatedSource.includes("const includeLatest ="), true);
  assert.equal(latestUpdatedSource.includes("Number.isFinite(date.getTime())"), true);
  assert.equal(latestUpdatedSource.includes("column.updatedAt.getTime()"), false);
  assert.equal(queriesSource.includes("updatedAt: true,\n              positionX: true,"), true);
});

test("folder ERD route reuses project access checks between version and payload queries", () => {
  assert.equal(queriesSource.includes("export async function getFolderErdVersionAndAccessForUser"), true);
  assert.equal(projectFolderErdRouteSource.includes("const projectAccess = await getApiProjectAccess(request, projectId);"), true);
  assert.equal(projectFolderErdRouteSource.includes("const { userId, ...access } = projectAccess;"), true);
  assert.equal(projectFolderErdRouteSource.includes("getFolderErdVersionAndAccessForUser(projectId, folderId, userId, access)"), true);
  assert.equal(projectFolderErdRouteSource.includes("getFolderErdForUser(projectId, folderId, userId, access)"), true);
  assert.equal(projectFolderErdRouteSource.includes("requireUser("), false);
});

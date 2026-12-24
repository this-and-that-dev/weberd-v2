import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const platformSource = readFileSync(new URL("./platform.ts", import.meta.url), "utf8");
const platformSchemaSource = readFileSync(new URL("./platform/schemas.ts", import.meta.url), "utf8");
const prismaSchemaSource = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8");

test("column server actions validate type against project DBMS", () => {
  assert.equal(platformSource.includes("assertColumnTypeAllowedForProject"), true);
  assert.equal(platformSource.includes("isColumnTypeAllowed"), true);
  assert.equal(platformSource.includes("현재 프로젝트 DBMS에서 지원하지 않는 컬럼 타입입니다."), true);
});

test("column persistence uses notNull instead of nullable", () => {
  const columnDefinitionSource = prismaSchemaSource.slice(
    prismaSchemaSource.indexOf("model ColumnDefinition"),
    prismaSchemaSource.indexOf("model TableClickHouseOrderByKey"),
  );

  assert.equal(columnDefinitionSource.includes("notNull"), true);
  assert.equal(columnDefinitionSource.includes("nullable"), false);
  assert.equal(platformSchemaSource.includes("notNull: z.preprocess"), true);
  assert.equal(platformSchemaSource.includes("applyNotNull: z.preprocess"), true);
  assert.equal(platformSource.includes("notNull: parsed.data.notNull"), true);
  assert.equal(platformSource.includes("data: updateData"), true);
});

test("ClickHouse column DBMS attributes are stored as a column child model", () => {
  const columnDefinitionSource = prismaSchemaSource.slice(
    prismaSchemaSource.indexOf("model ColumnDefinition"),
    prismaSchemaSource.indexOf("model TableClickHouseOrderByKey"),
  );
  const columnAttributeSource = prismaSchemaSource.slice(
    prismaSchemaSource.indexOf("model ColumnDbmsAttribute"),
    prismaSchemaSource.indexOf("model TableClickHouseOrderByKey"),
  );

  assert.equal(prismaSchemaSource.includes("enum ColumnDbmsAttributeKind"), true);
  assert.match(columnDefinitionSource, /dbmsAttributes\s+ColumnDbmsAttribute\[\]/);
  assert.match(columnAttributeSource, /kind\s+ColumnDbmsAttributeKind/);
  assert.equal(columnAttributeSource.includes("expression String"), true);
  assert.equal(columnAttributeSource.includes("@@unique([columnId, kind])"), true);
});

test("column grid saves record column update history with before and after snapshots", () => {
  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );

  assert.equal(saveColumnGridSource.includes("createProjectChangeLog(tx"), true);
  assert.equal(saveColumnGridSource.includes("targetType: ProjectChangeTargetType.COLUMN"), true);
  assert.equal(saveColumnGridSource.includes("actionType: ProjectChangeActionType.UPDATE"), true);
  assert.equal(saveColumnGridSource.includes("const beforeSnapshot = columnSnapshot(previousColumn);"), true);
  assert.equal(saveColumnGridSource.includes("const afterSnapshot = columnSnapshot("), true);
  assert.equal(saveColumnGridSource.includes("before: beforeSnapshot"), true);
  assert.equal(saveColumnGridSource.includes("after: afterSnapshot"), true);
});

test("column grid saves primary key constraints in the same server transaction", () => {
  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );
  const primaryKeySyncSource = platformSource.slice(
    platformSource.indexOf("async function syncPrimaryKeyConstraintFromColumnKeys"),
    platformSource.indexOf("export async function saveColumnGridAction"),
  );

  assert.equal(saveColumnGridSource.includes("const syncedConstraints = await syncPrimaryKeyConstraintFromColumnKeys(tx"), true);
  assert.equal(saveColumnGridSource.includes("constraints: syncedConstraints"), true);
  assert.equal(primaryKeySyncSource.includes("tx.tableConstraint.create"), true);
  assert.equal(primaryKeySyncSource.includes("tx.tableConstraintColumn.create"), true);
  assert.equal(primaryKeySyncSource.includes("tx.tableConstraintColumn.deleteMany"), true);
  assert.equal(primaryKeySyncSource.includes("syncColumnConstraintFlags(tx"), true);
});

test("constraint saves and deletes reuse batched column flag synchronization", () => {
  const syncFlagsSource = platformSource.slice(
    platformSource.indexOf("async function syncColumnConstraintFlags"),
    platformSource.indexOf("async function syncPrimaryKeyConstraintFromColumnKeys"),
  );
  const saveConstraintSource = platformSource.slice(
    platformSource.indexOf("export async function saveConstraintAction"),
    platformSource.indexOf("export async function deleteConstraintAction"),
  );
  const deleteConstraintSource = platformSource.slice(
    platformSource.indexOf("export async function deleteConstraintAction"),
    platformSource.indexOf("export async function createRelationshipAction"),
  );

  assert.equal(syncFlagsSource.includes("const primaryKeyColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const uniqueColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const indexColumnIds"), true);
  assert.equal(syncFlagsSource.includes("currentlyFlaggedColumns"), true);
  assert.equal(syncFlagsSource.includes("const stalePrimaryKeyColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const staleUniqueColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const staleIndexColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const missingPrimaryKeyColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const missingUniqueColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const missingIndexColumnIds"), true);
  assert.equal(syncFlagsSource.includes("const flagUpdates: Prisma.PrismaPromise<Prisma.BatchPayload>[] = [];"), true);
  assert.equal(syncFlagsSource.includes("await Promise.all(flagUpdates);"), true);
  assert.equal(syncFlagsSource.includes("tableId,\n      },\n      data: {\n        isPrimaryKey: false,\n        isUnique: false,\n        isIndexed: false,"), false);
  assert.equal(saveConstraintSource.includes("await syncColumnConstraintFlags(tx, parsed.data.tableId);"), true);
  assert.equal(deleteConstraintSource.includes("await syncColumnConstraintFlags(tx, parsed.data.tableId);"), true);
});

test("table management actions revalidate sample page only for sample return paths", () => {
  const revalidateHelperSource = platformSource.slice(
    platformSource.indexOf("function revalidateTableManagementPaths"),
    platformSource.indexOf("function fail("),
  );
  const actionSource = platformSource.slice(platformSource.indexOf("export async function createProjectAction"));

  assert.equal(revalidateHelperSource.includes('revalidatePath(`/projects/${projectId}`);'), true);
  assert.equal(revalidateHelperSource.includes('if (returnTo && isSampleTableManagementReturnPath(returnTo)) {'), true);
  assert.equal(revalidateHelperSource.includes('revalidatePath("/sample/table-management");'), true);
  assert.equal(actionSource.includes('revalidatePath("/sample/table-management");'), false);
  assert.equal(actionSource.includes("revalidateTableManagementPaths(parsed.data.projectId, returnTo);"), true);
});

test("panel mode constraint saves skip page revalidation", () => {
  const saveConstraintSource = platformSource.slice(
    platformSource.indexOf("export async function saveConstraintAction"),
    platformSource.indexOf("export async function deleteConstraintAction"),
  );
  const deleteConstraintSource = platformSource.slice(
    platformSource.indexOf("export async function deleteConstraintAction"),
    platformSource.indexOf("export async function createRelationshipAction"),
  );

  assert.equal(saveConstraintSource.includes("revalidateTableManagementPaths(parsed.data.projectId, returnTo);"), true);
  assert.equal(deleteConstraintSource.includes("revalidateTableManagementPaths(parsed.data.projectId, returnTo);"), true);
  assert.equal(saveConstraintSource.includes('if (!isPanelMode) {\n    revalidateTableManagementPaths(parsed.data.projectId, returnTo);\n    redirect(returnTo);\n  }'), true);
  assert.equal(deleteConstraintSource.includes('if (!isPanelMode) {\n    revalidateTableManagementPaths(parsed.data.projectId, returnTo);\n    redirect(returnTo);\n  }'), true);
});

test("column grid allows multiple key rows and syncs them as one composite primary key", () => {
  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );
  const primaryKeySyncSource = platformSource.slice(
    platformSource.indexOf("async function syncPrimaryKeyConstraintFromColumnKeys"),
    platformSource.indexOf("export async function saveColumnGridAction"),
  );

  assert.equal(saveColumnGridSource.includes("컬럼 탭에서는 단일 컬럼 PK만 지정할 수 있습니다."), false);
  assert.equal(primaryKeySyncSource.includes("복합 PK는 제약조건 탭에서 수정하세요."), false);
  assert.equal(saveColumnGridSource.includes("nextPrimaryKeyColumnIds"), true);
  assert.equal(primaryKeySyncSource.includes("nextPrimaryKeyColumnIds"), true);
  assert.equal(primaryKeySyncSource.includes("createMany"), true);
});

test("primary key sync does not query the global prisma client inside the transaction", () => {
  const primaryKeySyncSource = platformSource.slice(
    platformSource.indexOf("async function syncPrimaryKeyConstraintFromColumnKeys"),
    platformSource.indexOf("export async function saveColumnGridAction"),
  );

  assert.equal(primaryKeySyncSource.includes("await buildConstraintName("), false);
  assert.equal(primaryKeySyncSource.includes("await buildConstraintNameWithClient("), true);
  assert.equal(primaryKeySyncSource.includes("      tx,\n      projectId,"), true);
});

test("bulk column creation creates composite primary key constraints for new PK draft rows", () => {
  const createColumnsSource = platformSource.slice(
    platformSource.indexOf("export async function createColumnsAction"),
    platformSource.indexOf("export async function reorderColumnAction"),
  );

  assert.equal(createColumnsSource.includes("컬럼 탭에서는 단일 컬럼 PK만 지정할 수 있습니다."), false);
  assert.equal(createColumnsSource.includes("const createdPrimaryKeyColumnIds = createdColumns.filter((column) => column.isPrimaryKey).map((column) => column.id);"), true);
  assert.equal(createColumnsSource.includes("await syncPrimaryKeyConstraintFromColumnKeys(tx"), true);
  assert.equal(createColumnsSource.includes("nextPrimaryKeyColumnIds: createdPrimaryKeyColumnIds"), true);
});

test("column history summaries include table and column names", () => {
  assert.equal(platformSource.includes("function getColumnHistoryName"), true);
  assert.equal(platformSource.includes("function getTableHistoryName(table: { name: string; displayName?: string | null }) {\n  return table.name;\n}"), true);

  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );
  const updateColumnSource = platformSource.slice(
    platformSource.indexOf("export async function updateColumnAction"),
    platformSource.indexOf("export async function bulkUpdateColumnsAction"),
  );

  assert.equal(saveColumnGridSource.includes("targetName: getColumnHistoryName(table, updatedColumn.name)"), true);
  assert.equal(saveColumnGridSource.includes('targetKind: "컬럼"'), true);
  assert.equal(saveColumnGridSource.includes('action: "수정"'), true);
  assert.equal(saveColumnGridSource.includes("before: beforeSnapshot"), true);
  assert.equal(saveColumnGridSource.includes("after: afterSnapshot"), true);
  assert.equal(updateColumnSource.includes("targetName: getColumnHistoryName(column.table, updatedColumn.name)"), true);
  assert.equal(updateColumnSource.includes('targetKind: "컬럼"'), true);
  assert.equal(updateColumnSource.includes('action: "수정"'), true);
});

test("column grid saves record delete reorder and clickhouse order by history", () => {
  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );

  assert.equal(saveColumnGridSource.includes("deletedColumns.map"), true);
  assert.equal(saveColumnGridSource.includes("actionType: ProjectChangeActionType.DELETE"), true);
  assert.equal(saveColumnGridSource.includes("hasColumnOrderChanged"), true);
  assert.equal(saveColumnGridSource.includes("actionType: ProjectChangeActionType.REORDER"), true);
  assert.equal(saveColumnGridSource.includes("hasClickHouseOrderByChanged"), true);
  assert.equal(saveColumnGridSource.includes("ClickHouse ORDER BY"), true);
});

test("column grid saves ClickHouse column DBMS attributes only for ClickHouse projects", () => {
  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );

  assert.equal(saveColumnGridSource.includes("getClickHouseColumnAttributeRows("), true);
  assert.equal(saveColumnGridSource.includes('.getAll("clickhouseAttributeColumnId")'), true);
  assert.equal(platformSource.includes('formData.getAll(`clickhouseAttributeKind:${columnId}`)'), true);
  assert.equal(saveColumnGridSource.includes("columnDbmsAttribute.deleteMany"), true);
  assert.equal(saveColumnGridSource.includes("columnDbmsAttribute.createMany"), true);
  assert.equal(saveColumnGridSource.includes('dbmsType !== "CLICKHOUSE"'), true);
  assert.equal(saveColumnGridSource.includes("ClickHouse 프로젝트에서만 컬럼 추가 속성을 저장할 수 있습니다."), true);
  assert.equal(saveColumnGridSource.includes("ClickHouse 컬럼 추가 속성"), true);
});

test("column snapshots include ClickHouse column DBMS attributes", () => {
  assert.equal(platformSource.includes("function columnDbmsAttributesSnapshot"), true);
  assert.equal(platformSource.includes("dbmsAttributes: columnDbmsAttributesSnapshot(column.dbmsAttributes)"), true);
});

test("column grid delete removes constraints that reference deleted columns", () => {
  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );

  assert.equal(saveColumnGridSource.includes("constraintColumns"), true);
  assert.equal(saveColumnGridSource.includes("affectedConstraintIds"), true);
  assert.equal(saveColumnGridSource.includes("tx.tableConstraint.deleteMany"), true);
});

test("column reorder histories store readable column order names", () => {
  const createColumnsSource = platformSource.slice(
    platformSource.indexOf("export async function createColumnsAction"),
    platformSource.indexOf("export async function reorderColumnAction"),
  );
  const reorderColumnSource = platformSource.slice(
    platformSource.indexOf("export async function reorderColumnAction"),
    platformSource.indexOf("export async function updateColumnAction"),
  );
  const saveColumnGridSource = platformSource.slice(
    platformSource.indexOf("export async function saveColumnGridAction"),
    platformSource.indexOf("export async function deleteColumnAction"),
  );

  assert.equal(createColumnsSource.includes("columns: existingColumns.map((column) => column.name)"), true);
  assert.equal(createColumnsSource.includes("columns: orderedColumnNames"), true);
  assert.equal(reorderColumnSource.includes("columns: previousColumnOrderNames"), true);
  assert.equal(reorderColumnSource.includes("columns: nextColumnOrderNames"), true);
  assert.equal(saveColumnGridSource.includes("columns: previousOrderedColumnNames"), true);
  assert.equal(saveColumnGridSource.includes("columns: normalizedOrderedColumnNames"), true);
});

test("bulk column creation can insert new draft rows before an existing column", () => {
  const createColumnsSource = platformSource.slice(
    platformSource.indexOf("export async function createColumnsAction"),
    platformSource.indexOf("export async function reorderColumnAction"),
  );

  assert.equal(createColumnsSource.includes("insertBeforeColumnId"), true);
  assert.equal(createColumnsSource.includes("createdColumnBeforeGroups"), true);
  assert.equal(createColumnsSource.includes("...(createdColumnBeforeGroups.get(column.id) ?? [])"), true);
  assert.equal(createColumnsSource.includes("createdColumnGroups.get(\"\")"), true);
});

test("project change histories use readable target-first summaries", () => {
  const relationshipSource = platformSource.slice(
    platformSource.indexOf("export async function createRelationshipAction"),
    platformSource.indexOf("export async function importErdFileAction"),
  );
  const constraintSource = platformSource.slice(
    platformSource.indexOf("export async function saveConstraintAction"),
    platformSource.indexOf("export async function createRelationshipAction"),
  );
  const tablePlacementSource = platformSource.slice(
    platformSource.indexOf("export async function updateTablePositionsAction"),
    platformSource.indexOf("export async function createTextNoteAction"),
  );

  assert.equal(platformSource.includes("function getHistorySummary"), true);
  assert.equal(platformSource.includes("function relationshipEndpointName"), true);
  assert.equal(relationshipSource.includes("relationshipEndpointName(foreignKeyTable, foreignKeyColumn)"), true);
  assert.equal(relationshipSource.includes("relationshipEndpointName(referencedTable, referencedColumn)"), true);
  assert.equal(constraintSource.includes("getConstraintHistoryName(table, constraint.name)"), true);
  assert.equal(tablePlacementSource.includes("Object.fromEntries"), false);
  assert.equal(tablePlacementSource.includes("name: previousTable ? getTableHistoryName(previousTable) : table.tableId"), true);
});

test("relationship creation prevents duplicate many-to-many pairs and can create one-to-one unique constraint", () => {
  const relationshipSource = platformSource.slice(
    platformSource.indexOf("export async function createRelationshipAction"),
    platformSource.indexOf("export async function importErdFileAction"),
  );

  assert.equal(relationshipSource.includes("createUniqueConstraint"), true);
  assert.equal(relationshipSource.includes("RelationshipType.ONE_TO_ONE"), true);
  assert.equal(relationshipSource.includes("TableConstraintType.UNIQUE"), true);
  assert.equal(relationshipSource.includes("이미 같은 두 테이블의 N:M 관계가 있습니다."), true);
  assert.equal(relationshipSource.includes("manyToManyGroupId: { not: null }"), true);
});

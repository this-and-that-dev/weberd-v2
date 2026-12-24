import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const panelSource = readFileSync(new URL("./table-management-panel.tsx", import.meta.url), "utf8");
const tableManagementLayerSource = readFileSync(new URL("../projects/table-management-layer.tsx", import.meta.url), "utf8");
const globalsSource = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const columnsTabSource = panelSource.slice(
  panelSource.indexOf("function ColumnsTab("),
  panelSource.indexOf("type ConstraintDraft"),
);
const constraintsTabSource = panelSource.slice(
  panelSource.indexOf("function ConstraintsTab("),
  panelSource.indexOf("function RelationshipsTab("),
);
const constraintListSectionSource = panelSource.slice(
  panelSource.indexOf("function ConstraintListSection("),
  panelSource.indexOf("function buildConstraintNamePreview("),
);

test("column grid rows expose a drag handle for changing column order", () => {
  assert.equal(panelSource.includes("GripVertical"), true);
  assert.equal(panelSource.includes("draggable={!isDragDisabled}"), true);
  assert.equal(panelSource.includes("aria-label={`${column.name} 컬럼 순서 드래그`}"), true);
  assert.equal(panelSource.includes("cursor-grab"), true);
});

test("column drag and drop reorders visible columns through the existing column order save form", () => {
  assert.equal(panelSource.includes("draggingColumnId"), true);
  assert.equal(panelSource.includes("dragOverColumnId"), true);
  assert.equal(panelSource.includes("moveColumnToTarget"), true);
  assert.equal(panelSource.includes("setVisibleColumns((currentColumns) => moveColumnToTarget"), true);
  assert.equal(panelSource.includes("orderedColumnIds={visibleColumns.map((column) => column.id)}"), true);
});

test("column drag is disabled while adding or saving columns", () => {
  assert.equal(panelSource.includes("isDragDisabled={isAddingColumn || isSavingColumns}"), true);
});

test("column drag prevents browser navigation when dropped outside the grid", () => {
  assert.equal(panelSource.includes("isColumnDragActive"), true);
  assert.equal(panelSource.includes("preventExternalColumnDrop"), true);
  assert.equal(panelSource.includes('window.addEventListener("dragover", preventExternalColumnDrop)'), true);
  assert.equal(panelSource.includes('window.addEventListener("drop", preventExternalColumnDrop)'), true);
  assert.equal(panelSource.includes('window.removeEventListener("drop", preventExternalColumnDrop)'), true);
  assert.equal(panelSource.includes('if (event.type === "drop")'), true);
});

test("new column draft rows can be dragged before existing columns and marked as primary keys", () => {
  assert.equal(panelSource.includes("beforeColumnId: string;"), true);
  assert.equal(panelSource.includes("startNewColumnDrag"), true);
  assert.equal(panelSource.includes("dropNewColumnBeforeColumn"), true);
  assert.equal(panelSource.includes("name={`insertBeforeColumnId:${row.id}`}"), true);
  assert.equal(panelSource.includes("aria-label={`${row.id} 신규 컬럼 순서 드래그`}"), true);
  assert.equal(panelSource.includes("name={`isPrimaryKey:${row.id}`}"), true);
  assert.equal(panelSource.includes("setIsPrimaryKey(event.target.checked)"), true);
});

test("new column draft rows use a compact rounded-square N badge instead of a full New label", () => {
  const newColumnInputRowSource = panelSource.slice(panelSource.indexOf("function NewColumnInputRow("));

  assert.equal(newColumnInputRowSource.includes("inline-flex size-5 shrink-0 items-center justify-center rounded-sm"), true);
  assert.equal(newColumnInputRowSource.includes("rounded-full"), false);
  assert.equal(/>\s*N\s*<\/span>/.test(newColumnInputRowSource), true);
  assert.equal(/>\s*New\s*<\/span>/.test(newColumnInputRowSource), false);
});

test("new column draft rows turn the N badge into a remove button on hover", () => {
  const newColumnInputRowSource = panelSource.slice(
    panelSource.indexOf("function NewColumnInputRow("),
    panelSource.indexOf("function ExistingColumnRow("),
  );

  assert.equal(newColumnInputRowSource.includes('aria-label="신규 컬럼 입력 행 제거"'), true);
  assert.equal(newColumnInputRowSource.includes('title="신규 컬럼 입력 행 제거"'), true);
  assert.equal(newColumnInputRowSource.includes("group-hover:hidden"), true);
  assert.equal(newColumnInputRowSource.includes("group-focus-visible:hidden"), true);
  assert.equal(newColumnInputRowSource.includes("group-hover:block"), true);
  assert.equal(newColumnInputRowSource.includes("group-focus-visible:block"), true);
  assert.equal(newColumnInputRowSource.includes("<X size={10} aria-hidden />"), true);
  assert.equal(newColumnInputRowSource.includes("<Trash2 size={13} aria-hidden />"), false);
});

test("new column draft rows append another row below on Enter from single-line inputs", () => {
  const columnsTabSource = panelSource.slice(
    panelSource.indexOf("function ColumnsTab("),
    panelSource.indexOf("async function submitFormById("),
  );
  const newColumnInputRowSource = panelSource.slice(
    panelSource.indexOf("function NewColumnInputRow("),
    panelSource.indexOf("function ExistingColumnRow("),
  );

  assert.equal(columnsTabSource.includes("focusedNewColumnRowId"), true);
  assert.equal(columnsTabSource.includes("appendNewColumnRowAfterDraft"), true);
  assert.equal(columnsTabSource.includes("setFocusedNewColumnRowId(nextRow.id)"), true);
  assert.equal(newColumnInputRowSource.includes("onAppendAfter"), true);
  assert.equal(newColumnInputRowSource.includes('event.key !== "Enter"'), true);
  assert.equal(newColumnInputRowSource.includes("event.nativeEvent.isComposing"), true);
  assert.equal(newColumnInputRowSource.includes("event.preventDefault()"), true);
  assert.equal(newColumnInputRowSource.includes("onKeyDown={handleSequentialInputKeyDown}"), true);
});

test("new column draft rows leave Not Null unchecked by default", () => {
  const newColumnInputRowSource = panelSource.slice(
    panelSource.indexOf("function NewColumnInputRow("),
    panelSource.indexOf("function ExistingColumnRow("),
  );

  assert.equal(newColumnInputRowSource.includes("const [isNotNull, setIsNotNull] = useState(false);"), true);
  assert.equal(newColumnInputRowSource.includes("setIsNotNull(true);"), true);
});

test("table management panel closes with Escape through the guarded close flow", () => {
  assert.equal(panelSource.includes('event.key !== "Escape"'), true);
  assert.equal(panelSource.includes('window.addEventListener("keydown", handleEscapeClose)'), true);
  assert.equal(panelSource.includes('window.removeEventListener("keydown", handleEscapeClose)'), true);
  assert.equal(panelSource.includes("requestPanelClose"), true);
});

test("table management panel opens as a centered modal", () => {
  assert.equal(panelSource.includes("left-1/2 top-1/2"), true);
  assert.equal(panelSource.includes("-translate-x-1/2 -translate-y-1/2"), true);
  assert.equal(panelSource.includes("h-[min(820px,calc(100vh-32px))]"), true);
  assert.equal(panelSource.includes("w-[min(1040px,calc(100vw-32px))]"), true);
  assert.equal(panelSource.includes("right-4 top-4"), false);
});

test("table management layer remounts only when the selected table changes", () => {
  assert.equal(tableManagementLayerSource.includes("key={table.id}"), true);
  assert.equal(tableManagementLayerSource.includes("key={`${table.id}:${initialTab}"), false);
  assert.equal(tableManagementLayerSource.includes("${initialColumnId ?? \"\"}"), false);
  assert.equal(tableManagementLayerSource.includes("${table.columns.map"), false);
});

test("table management panel syncs tab and column selection without remounting", () => {
  assert.equal(panelSource.includes("syncedInitialTab"), true);
  assert.equal(panelSource.includes("syncedInitialColumnId"), true);
});

test("table management panel confirms close when there are unsaved edits", () => {
  assert.equal(panelSource.includes("dirtyScopes"), true);
  assert.equal(panelSource.includes("hasUnsavedChanges"), true);
  assert.equal(panelSource.includes("window.confirm"), true);
  assert.equal(panelSource.includes("저장하지 않은 변경사항이 있습니다. 닫으시겠습니까?"), true);
});

test("table management panel marks edits dirty and clears them after saves", () => {
  assert.equal(panelSource.includes("markPanelDirty"), true);
  assert.equal(panelSource.includes("clearPanelDirty"), true);
  assert.equal(panelSource.includes('onInputCapture={() => markPanelDirty(activeTab)}'), true);
  assert.equal(panelSource.includes('onSaved={() => clearPanelDirty("table")}'), true);
  assert.equal(panelSource.includes('onSaved={() => clearPanelDirty("columns")}'), true);
  assert.equal(panelSource.includes('onSaved={() => clearPanelDirty("constraints")}'), true);
});

test("columns tab does not notify parent state from inside visible column state updaters", () => {
  assert.equal(columnsTabSource.includes("setVisibleColumns((currentColumns) => {\n          const nextColumns = insertCreatedColumns(currentColumns, createdColumns);\n          onColumnsChanged?.(nextColumns);"), false);
  assert.equal(columnsTabSource.includes("setVisibleColumns((currentColumns) => {\n      const currentIndex = currentColumns.findIndex((column) => column.id === selectedColumn.id);"), false);
  assert.equal(columnsTabSource.includes("onDirty();\n      return nextColumns;"), false);
});

test("constraints tab lets primary key constraints save column order changes", () => {
  assert.equal(constraintsTabSource.includes('{isPrimaryKeyReadonly ? <input name="type" type="hidden" value={draft.type} /> : null}'), true);
  assert.equal(constraintsTabSource.includes('{isPrimaryKeyReadonly ? <input name="name" type="hidden" value={draft.name} /> : null}'), true);
  assert.equal(constraintsTabSource.includes("disabled={isSavingConstraint || isDeletingConstraint}"), true);
  assert.equal(constraintsTabSource.includes("disabled={isPrimaryKeyReadonly || index === 0 || isSavingConstraint}"), false);
  assert.equal(constraintsTabSource.includes("disabled={isPrimaryKeyReadonly || index === draft.columnIds.length - 1 || isSavingConstraint}"), false);
  assert.equal(constraintsTabSource.includes("PK는 컬럼 탭의 Key 체크박스에서 수정하세요."), false);
});

test("constraints tab lets included columns reorder by drag handle", () => {
  assert.equal(constraintsTabSource.includes("draggingConstraintColumnId"), true);
  assert.equal(constraintsTabSource.includes("dragOverConstraintColumnId"), true);
  assert.equal(constraintsTabSource.includes("startConstraintColumnDrag"), true);
  assert.equal(constraintsTabSource.includes("dropConstraintColumnOnTarget"), true);
  assert.equal(constraintsTabSource.includes("draggable={!isSavingConstraint}"), true);
  assert.equal(constraintsTabSource.includes('aria-label={`${column?.name ?? "선택 컬럼"} 순서 드래그`}'), true);
});

test("constraints tab shows the exact drag insertion side for included columns", () => {
  assert.equal(panelSource.includes('type ConstraintColumnDropSide = "before" | "after";'), true);
  assert.equal(constraintsTabSource.includes("dragOverConstraintColumnDropSide"), true);
  assert.equal(constraintsTabSource.includes("getConstraintColumnDropSide"), true);
  assert.equal(constraintsTabSource.includes("moveDraftColumnToTarget(currentDraft.columnIds, draggingConstraintColumnId, columnId, dragOverConstraintColumnDropSide)"), true);
  assert.equal(constraintsTabSource.includes("before:absolute before:left-2 before:right-2 before:top-0"), true);
  assert.equal(constraintsTabSource.includes("after:absolute after:bottom-0 after:left-2 after:right-2"), true);
});

test("constraints tab exposes delete per row and disables primary key deletion", () => {
  assert.equal(constraintsTabSource.includes('aria-label="선택한 제약조건 삭제"'), false);
  assert.equal(constraintsTabSource.includes("onDeleteConstraint={deleteConstraint}"), true);
  assert.equal(constraintListSectionSource.includes('aria-label={`${constraint.name} 제약조건 삭제`}'), true);
  assert.equal(constraintListSectionSource.includes('title={isPrimaryKey ? "PK는 컬럼 탭의 Key 체크박스에서 해제하세요." : "제약조건 삭제"}'), true);
  assert.equal(constraintListSectionSource.includes("disabled={isPrimaryKey || isDeletingConstraint}"), true);
  assert.equal(constraintListSectionSource.includes("grid-cols-[minmax(0,1fr)_40px]"), true);
});

test("constraints tab uses the provided return path instead of the sample page", () => {
  assert.equal(constraintsTabSource.includes('`/sample/table-management?tableId=${table.id}&tab=constraints`'), false);
  assert.equal(panelSource.includes("returnToBasePath={returnToBasePath}"), true);
  assert.equal(constraintsTabSource.includes("returnToBasePath,"), true);
  assert.equal(constraintsTabSource.includes("returnToBasePath: string;"), true);
  assert.equal(constraintsTabSource.includes('getTableManagementReturnTo(returnToBasePath, table.id, "constraints")'), true);
});

test("column grid save submits all edited existing rows together", () => {
  const actionSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");

  assert.equal(panelSource.includes("name=\"updatedColumnId\""), true);
  assert.equal(panelSource.includes("dirtyColumnIds"), true);
  assert.equal(panelSource.includes("onChangeCapture={onMarkDirty}"), true);
  assert.equal(panelSource.includes('name={`name:${column.id}`}'), true);
  assert.equal(panelSource.includes('name={`type:${column.id}`}'), true);
  assert.equal(panelSource.includes("? columnGridFormId"), true);
  assert.equal(actionSource.includes('readFormList(formData, "updatedColumnId")'), true);
  assert.equal(actionSource.includes("getColumnGridUpdateRows"), true);
});

test("column save validation treats whitespace-only required values as empty", () => {
  const validateColumnFormSource = panelSource.slice(
    panelSource.indexOf("function validateColumnForm("),
    panelSource.indexOf("function startColumnResize("),
  );

  assert.equal(panelSource.includes("function getRequiredColumnFieldValue("), true);
  assert.equal(panelSource.includes("return String(formData.get(fieldName) ?? \"\").trim();"), true);
  assert.equal(validateColumnFormSource.includes("getRequiredColumnFieldValue(formData, `name:${rowId}`)"), true);
  assert.equal(validateColumnFormSource.includes("getRequiredColumnFieldValue(formData, `type:${rowId}`)"), true);
  assert.equal(validateColumnFormSource.includes("getRequiredColumnFieldValue(formData, `name:${updateColumnId}`)"), true);
  assert.equal(validateColumnFormSource.includes("getRequiredColumnFieldValue(formData, `type:${updateColumnId}`)"), true);
  assert.equal(validateColumnFormSource.includes('return "컬럼 Name을 입력하세요.";'), true);
  assert.equal(validateColumnFormSource.includes('return "컬럼 Type을 선택하세요.";'), true);
});

test("column Key changes sync primary key constraints from the column grid save result", () => {
  assert.equal(panelSource.includes("onConstraintsChanged?: (constraints: TableManagementConstraintData[]) => void;"), true);
  assert.equal(panelSource.includes("const savedColumnGridConstraints = readSavedColumnGridConstraintsResult(result);"), true);
  assert.equal(panelSource.includes("onConstraintsChanged?.(savedColumnGridConstraints);"), true);
  assert.equal(panelSource.includes("saveSingleColumnConstraint("), false);
  assert.equal(panelSource.includes("deleteConstraintById("), false);
});

test("constraint saves notify parent state so reopening keeps saved primary keys", () => {
  assert.equal(constraintsTabSource.includes("onConstraintsChanged"), true);
  assert.equal(constraintsTabSource.includes("onConstraintsChanged?.(nextConstraints);"), true);
});

test("save column grid action persists clickhouse order by keys", () => {
  const source = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");

  assert.equal(source.includes('formData.getAll("clickhouseOrderByColumnId")'), true);
  assert.equal(source.includes("tableClickHouseOrderByKey.deleteMany"), true);
  assert.equal(source.includes("tableClickHouseOrderByKey.createMany"), true);
  assert.equal(source.includes('dbmsType !== "CLICKHOUSE"'), true);
});

test("ClickHouse columns tab exposes MergeTree order by controls", () => {
  assert.equal(panelSource.includes("Order By"), true);
  assert.equal(panelSource.includes('name="clickhouseOrderByColumnId"'), true);
  assert.equal(panelSource.includes('table.dbmsType === "CLICKHOUSE"'), true);
  assert.equal(panelSource.includes("Order By 포함"), true);
});

test("ClickHouse selected column exposes DBMS attribute controls", () => {
  assert.equal(panelSource.includes("ClickHouse 추가 속성"), true);
  assert.equal(panelSource.includes('name={`clickhouseAttributeKind:${column.id}`}'), true);
  assert.equal(panelSource.includes('name={`clickhouseAttributeExpression:${column.id}`}'), true);
  assert.equal(panelSource.includes('name={`clickhouseAttributeSortOrder:${column.id}`}'), true);
  assert.equal(panelSource.includes("MATERIALIZED"), true);
  assert.equal(panelSource.includes("ALIAS"), true);
  assert.equal(panelSource.includes("EPHEMERAL"), true);
  assert.equal(panelSource.includes("CODEC"), true);
  assert.equal(panelSource.includes("TTL"), true);
  assert.equal(panelSource.includes("ClickHouseColumnAttributeFields"), true);
});

test("ClickHouse DBMS attribute controls can remove persisted rows before saving", () => {
  assert.equal(panelSource.includes("removedAttributes"), true);
  assert.equal(panelSource.includes("setRemovedAttributes"), true);
  assert.equal(panelSource.includes("추가 속성 삭제"), true);
  assert.equal(panelSource.includes("Trash2"), true);
});

test("column grid save syncs ClickHouse DBMS attributes from the submitted form", () => {
  assert.equal(panelSource.includes("getClickHouseDbmsAttributesFromForm"), true);
  assert.equal(panelSource.includes('formData.getAll(`clickhouseAttributeKind:${column.id}`)'), true);
  assert.equal(panelSource.includes("dbmsAttributes: getClickHouseDbmsAttributesFromForm(column, formData)"), true);
});

test("ClickHouse DBMS attribute blank row remounts after persisted attributes change", () => {
  assert.equal(panelSource.includes("dbmsAttributeSignature"), true);
  assert.equal(panelSource.includes("id: `${column.id}:new:${dbmsAttributeSignature}`"), true);
});

test("ClickHouse DBMS attribute removed row state resets after persisted attributes change", () => {
  assert.equal(panelSource.includes("removedAttributes.signature === dbmsAttributeSignature"), true);
  assert.equal(panelSource.includes("current.signature === dbmsAttributeSignature"), true);
});

test("ClickHouse template column types expose an inner type selector and submit a composed type value", () => {
  assert.equal(panelSource.includes("ColumnTypeSelect"), true);
  assert.equal(panelSource.includes("getColumnTypeTemplateInnerOptions"), true);
  assert.equal(panelSource.includes("buildColumnTypeValue"), true);
  assert.equal(panelSource.includes("parseColumnTypeTemplateValue"), true);
  assert.equal(panelSource.includes('name={name} type="hidden" value={resolvedTypeValue}'), true);
  assert.equal(panelSource.includes("Inner Type"), true);
});

test("column type grid width starts compact and remains resizable", () => {
  assert.match(panelSource, /const initialColumnWidths[\s\S]*name: 144,/);
  assert.match(panelSource, /const initialColumnWidths[\s\S]*displayName: 136,/);
  assert.match(panelSource, /const minColumnWidths[\s\S]*name: 104,/);
  assert.match(panelSource, /const minColumnWidths[\s\S]*displayName: 104,/);
  assert.match(panelSource, /const initialColumnWidths[\s\S]*type: 120,/);
  assert.match(panelSource, /const minColumnWidths[\s\S]*type: 96,/);
  assert.match(panelSource, /const maxColumnWidths[\s\S]*type: 240,/);
  assert.match(panelSource, /const initialColumnWidths[\s\S]*length: 48,/);
  assert.match(panelSource, /const minColumnWidths[\s\S]*length: 40,/);
  assert.match(panelSource, /const maxColumnWidths[\s\S]*length: 88,/);
  assert.match(panelSource, /const initialColumnWidths[\s\S]*scale: 44,/);
  assert.match(panelSource, /const minColumnWidths[\s\S]*scale: 40,/);
  assert.match(panelSource, /const maxColumnWidths[\s\S]*scale: 72,/);
  assert.match(panelSource, /const initialColumnWidths[\s\S]*defaultValue: 84,/);
  assert.match(panelSource, /const minColumnWidths[\s\S]*defaultValue: 64,/);
  assert.match(panelSource, /const maxColumnWidths[\s\S]*defaultValue: 168,/);
  assert.match(panelSource, /const initialColumnWidths[\s\S]*comment: 220,/);
  assert.match(panelSource, /const minColumnWidths[\s\S]*comment: 128,/);
  assert.match(panelSource, /const maxColumnWidths[\s\S]*comment: 520,/);
});

test("column grid input rows use compact 11px text", () => {
  assert.equal(panelSource.includes("px-2 py-1 text-[12px] font-semibold"), true);
  assert.equal(panelSource.includes("text-[11px]"), true);
  assert.equal(panelSource.includes("font-mono text-[11px]"), true);
  assert.equal(panelSource.includes("px-1.5 text-[11px] outline-none"), true);
  assert.equal(panelSource.includes("h-6 w-full rounded-sm"), true);
  assert.equal(panelSource.includes("gap-1.5 border-b px-2 py-1"), true);
  assert.equal(panelSource.includes('className="column-grid-checkbox"'), true);
  assert.equal(globalsSource.includes(".column-grid-checkbox:checked"), true);
  assert.equal(globalsSource.includes("font: inherit"), false);
  assert.equal(globalsSource.includes("font-family: inherit"), true);
});

test("column grid toolbar buttons use a compact consistent size", () => {
  assert.equal(panelSource.includes("flex min-h-9 items-start justify-between gap-3"), true);
  assert.equal(panelSource.includes("text-sm font-semibold leading-5"), true);
  assert.equal(panelSource.includes("이름, 표시명, 타입, 기본값과 설명을 한 줄에서 수정합니다."), true);
  assert.equal(panelSource.includes("flex flex-wrap justify-end gap-1"), true);
  assert.equal(panelSource.includes("inline-flex size-7 shrink-0 items-center justify-center rounded-sm bg-surface-muted"), true);
  assert.equal(panelSource.includes("inline-flex size-7 shrink-0 items-center justify-center rounded-sm bg-accent"), true);
  assert.equal(panelSource.includes("inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-red-200"), true);
  assert.equal(panelSource.includes("<Save size={13} aria-hidden />"), true);
  assert.equal(panelSource.includes("<Trash2 size={13} aria-hidden />"), true);
});

test("column grid headers use Korean labels for editable text and metric columns", () => {
  assert.equal(panelSource.includes('{ key: "name", label: "이름", required: true }'), true);
  assert.equal(panelSource.includes('{ key: "displayName", label: "속성명" }'), true);
  assert.equal(panelSource.includes('{ key: "notNull", label: "Not Null" }'), true);
  assert.equal(panelSource.includes('{ key: "length", label: "길이" }'), true);
  assert.equal(panelSource.includes('{ key: "scale", label: "소수점" }'), true);
});

test("column grid Not Null checkbox submits notNull when checked", () => {
  assert.equal(panelSource.includes("const [isNotNull, setIsNotNull] = useState(column.notNullValue);"), true);
  assert.equal(panelSource.includes('isNotNull ? <input form={formId} name={`notNull:${row.id}`} type="hidden" value="on" /> : null'), true);
  assert.equal(panelSource.includes('isNotNull ? <input form={gridFormId} name={`notNull:${column.id}`} type="hidden" value="on" /> : null'), true);
  assert.equal(panelSource.includes("setIsNotNull(event.target.checked)"), true);
});

test("columns tab gives the column grid the remaining panel height and scrolls inside the grid", () => {
  assert.equal(
    panelSource.includes("activeTab === \"columns\" || activeTab === \"constraints\" ? \"overflow-hidden\" : \"overflow-auto\""),
    true,
  );
  assert.equal(columnsTabSource.includes("className=\"flex min-h-0 flex-1 flex-col gap-4\""), true);
  assert.equal(columnsTabSource.includes("className=\"min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle pb-4\""), true);
  assert.equal(columnsTabSource.includes("className=\"shrink-0 rounded-md border border-border-subtle bg-surface-muted/40 p-3\""), true);
  assert.equal(columnsTabSource.includes("className=\"overflow-x-auto rounded-md border border-border-subtle pb-4\""), false);
});

test("constraints tab expands the list and edit area to the remaining panel height", () => {
  assert.equal(
    panelSource.includes("activeTab === \"columns\" || activeTab === \"constraints\" ? \"overflow-hidden\" : \"overflow-auto\""),
    true,
  );
  assert.equal(constraintsTabSource.includes("className=\"flex min-h-0 flex-1 flex-col gap-4\""), true);
  assert.equal(constraintsTabSource.includes("className=\"grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(260px,300px)_minmax(0,1fr)]\""), true);
  assert.equal(constraintsTabSource.includes("className=\"min-h-0 overflow-auto rounded-md border border-border-subtle bg-surface\""), true);
  assert.equal(
    constraintsTabSource.includes("className=\"grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3 rounded-md border border-border-subtle bg-surface-muted/40 p-3\""),
    true,
  );
  assert.equal(constraintsTabSource.includes("className=\"grid min-h-0 gap-3 lg:grid-cols-2\""), true);
  assert.equal(constraintsTabSource.includes("className=\"flex min-h-0 flex-col\""), true);
  assert.equal(constraintsTabSource.includes("max-h-[760px]"), false);
});

test("column grid type select and numeric fields use compact controls", () => {
  assert.equal(panelSource.includes("ChevronDown"), true);
  assert.equal(panelSource.includes("appearance-none rounded-sm border px-1.5 py-0.5 pr-5"), true);
  assert.equal(panelSource.includes("column-grid-number-input"), true);
});

test("column type combobox filters DBMS type options while preserving the submitted value", () => {
  assert.equal(panelSource.includes('role="combobox"'), true);
  assert.equal(panelSource.includes("typeSearchTerm"), true);
  assert.equal(panelSource.includes("activeTypeOptionIndex"), true);
  assert.equal(panelSource.includes("typeListboxPosition"), true);
  assert.equal(panelSource.includes("const preferredMaxHeight = 280;"), true);
  assert.equal(panelSource.includes("filteredTypeOptions"), true);
  assert.equal(panelSource.includes("label.includes(query) || value.includes(query)"), true);
  assert.equal(panelSource.includes('event.key === "Enter"'), true);
  assert.equal(panelSource.includes("selectType(option.value)"), true);
  assert.equal(panelSource.includes('className="fixed z-[70]'), true);
  assert.equal(panelSource.includes("createPortal(typeListbox, document.body)"), true);
  assert.equal(panelSource.includes('role="listbox"'), true);
  assert.equal(panelSource.includes('role="option"'), true);
  assert.equal(panelSource.includes('name={name} type="hidden" value={resolvedTypeValue}'), true);
});

test("existing column type changes mark the row dirty even when selected from the portal list", () => {
  assert.equal(panelSource.includes("onValueChange?: () => void;"), true);
  assert.equal(panelSource.includes("onValueChange?.();"), true);
  assert.equal(panelSource.includes("onValueChange={onMarkDirty}"), true);
});

test("new column type changes also mark the columns tab dirty when selected from the portal list", () => {
  assert.equal(panelSource.includes("onDirty: () => void;"), true);
  assert.equal(panelSource.includes("onValueChange={onDirty}"), true);
});

test("relationship delete action is exposed as an icon button", () => {
  assert.equal(panelSource.includes('aria-label="관계 삭제"'), true);
  assert.equal(panelSource.includes('title="관계 삭제"'), true);
  assert.equal(panelSource.includes("<Trash2 size={14} aria-hidden />"), true);
});

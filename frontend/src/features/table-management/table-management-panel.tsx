"use client";

import { ArrowDown, ArrowUp, ChevronDown, Columns3, GripVertical, KeyRound, Link2, LoaderCircle, Plus, Save, Table2, Trash2, X } from "lucide-react";
import type { DragEvent as ReactDragEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from "react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useToast } from "@/components/ui/toast-provider";
import { getRelationshipCardinalityLabel } from "@/features/projects/relationship-cardinality.mjs";
import { getProjectSaveFailureMessage, reportProjectDiagnosticLog } from "@/features/projects/project-save-status";
import {
  buildColumnTypeValue,
  getDefaultColumnType,
  getColumnTypeOptions,
  getColumnTypeTemplateInnerOptions,
  isColumnTypeAllowed,
  isColumnTypeTemplate,
  parseColumnTypeTemplateValue,
  type ProjectDbmsType,
} from "@/lib/dbms/column-types";

import type {
  TableManagementAction,
  TableManagementColumnData,
  TableManagementColumnDbmsAttributeKind,
  TableManagementConstraintData,
  TableManagementConstraintType,
  TableManagementData,
  TableManagementRelationshipData,
  TableManagementTableDetails,
  TableManagementTabKey,
} from "./table-management-types";
import { getTableRelationshipsForTable } from "./table-management-model.mjs";

type ColumnWidthKey =
  | "order"
  | "name"
  | "displayName"
  | "key"
  | "notNull"
  | "type"
  | "length"
  | "scale"
  | "defaultValue"
  | "comment";
type NewColumnDraftRow = {
  afterColumnId: string;
  beforeColumnId: string;
  id: string;
};
type DirtyScope = Exclude<TableManagementTabKey, "relationships">;
type CreatedColumnResult = TableManagementColumnData & {
  insertAfterColumnId?: string;
  insertBeforeColumnId?: string;
};

const columnHeaderConfig: Array<{
  key: ColumnWidthKey;
  label: string;
  required?: boolean;
}> = [
  { key: "order", label: "No" },
  { key: "name", label: "이름", required: true },
  { key: "displayName", label: "속성명" },
  { key: "key", label: "Key" },
  { key: "notNull", label: "Not Null" },
  { key: "type", label: "Type" },
  { key: "length", label: "길이" },
  { key: "scale", label: "소수점" },
  { key: "defaultValue", label: "Default" },
  { key: "comment", label: "Comment" },
];

const initialColumnWidths: Record<ColumnWidthKey, number> = {
  order: 34,
  name: 144,
  displayName: 136,
  key: 40,
  notNull: 60,
  type: 120,
  length: 48,
  scale: 44,
  defaultValue: 84,
  comment: 220,
};

const minColumnWidths: Record<ColumnWidthKey, number> = {
  order: 32,
  name: 104,
  displayName: 104,
  key: 36,
  notNull: 56,
  type: 96,
  length: 40,
  scale: 40,
  defaultValue: 64,
  comment: 128,
};

const maxColumnWidths: Record<ColumnWidthKey, number> = {
  order: 72,
  name: 320,
  displayName: 320,
  key: 72,
  notNull: 88,
  type: 240,
  length: 88,
  scale: 72,
  defaultValue: 168,
  comment: 520,
};

const columnGridGap = 6;
const columnGridHorizontalPadding = 20;
const clickHouseColumnAttributeKinds: TableManagementColumnDbmsAttributeKind[] = [
  "MATERIALIZED",
  "ALIAS",
  "EPHEMERAL",
  "CODEC",
  "TTL",
];

function getColumnGridTemplate(columnWidths: Record<ColumnWidthKey, number>) {
  return `${columnWidths.order}px ${columnWidths.name}px ${columnWidths.displayName}px ${columnWidths.key}px ${columnWidths.notNull}px ${columnWidths.type}px ${columnWidths.length}px ${columnWidths.scale}px ${columnWidths.defaultValue}px ${columnWidths.comment}px`;
}

function getColumnGridWidth(columnWidths: Record<ColumnWidthKey, number>) {
  const totalColumnWidth = Object.values(columnWidths).reduce((total, width) => total + width, 0);
  const totalGapWidth = (columnHeaderConfig.length - 1) * columnGridGap;

  return totalColumnWidth + totalGapWidth + columnGridHorizontalPadding;
}

export function TableManagementPanel({
  canEdit = true,
  createColumnsAction,
  deleteConstraintAction,
  deleteRelationshipAction,
  errorMessage,
  initialAddingColumn = false,
  initialColumnId,
  initialTab = "table",
  onColumnsChanged,
  onConstraintsChanged,
  onRelationshipDeleted,
  onTableChanged,
  onActiveTabChange,
  onClose,
  returnToBasePath = "/sample/table-management",
  saveColumnGridAction,
  saveConstraintAction,
  table,
  updateTableAction,
  projectDbmsType = "POSTGRESQL",
}: {
  canEdit?: boolean;
  createColumnsAction: TableManagementAction;
  deleteConstraintAction: TableManagementAction;
  deleteRelationshipAction?: TableManagementAction;
  errorMessage?: string;
  initialAddingColumn?: boolean;
  initialColumnId?: string;
  initialTab?: TableManagementTabKey;
  onColumnsChanged?: (columns: TableManagementColumnData[], clickhouseOrderByColumnIds?: string[]) => void;
  onConstraintsChanged?: (constraints: TableManagementConstraintData[]) => void;
  onRelationshipDeleted?: (relationshipId: string) => void | Promise<void>;
  onTableChanged?: (tableDetails: TableManagementTableDetails) => void;
  onActiveTabChange?: (tab: TableManagementTabKey) => void;
  onClose: () => void;
  returnToBasePath?: string;
  saveColumnGridAction: TableManagementAction;
  saveConstraintAction: TableManagementAction;
  table: TableManagementData;
  updateTableAction: TableManagementAction;
  projectDbmsType?: ProjectDbmsType;
}) {
  const [tabState, setTabState] = useState({
    activeTab: initialTab,
    syncedInitialTab: initialTab,
  });
  let activeTab = tabState.activeTab;

  if (tabState.syncedInitialTab !== initialTab) {
    activeTab = initialTab;
    setTabState({
      activeTab: initialTab,
      syncedInitialTab: initialTab,
    });
  }
  const [tableDetails, setTableDetails] = useState({
    auxiliaryName: table.auxiliaryName,
    description: table.description,
    displayName: table.displayName,
    name: table.name,
  });
  const [dirtyScopes, setDirtyScopes] = useState<Set<DirtyScope>>(new Set());
  const hasUnsavedChanges = dirtyScopes.size > 0;
  const currentTable = {
    ...table,
    ...tableDetails,
  };

  function isDirtyScope(tab: TableManagementTabKey): tab is DirtyScope {
    return tab !== "relationships";
  }

  const markPanelDirty = useCallback((scope: TableManagementTabKey) => {
    if (!isDirtyScope(scope)) {
      return;
    }

    setDirtyScopes((currentScopes) => {
      if (currentScopes.has(scope)) {
        return currentScopes;
      }

      return new Set([...currentScopes, scope]);
    });
  }, []);

  const clearPanelDirty = useCallback((scope: DirtyScope) => {
    setDirtyScopes((currentScopes) => {
      if (!currentScopes.has(scope)) {
        return currentScopes;
      }

      const nextScopes = new Set(currentScopes);
      nextScopes.delete(scope);
      return nextScopes;
    });
  }, []);

  const requestPanelClose = useCallback(() => {
    if (
      hasUnsavedChanges &&
      !window.confirm("저장하지 않은 변경사항이 있습니다. 닫으시겠습니까?")
    ) {
      return;
    }

    onClose();
  }, [hasUnsavedChanges, onClose]);

  useEffect(() => {
    function handleEscapeClose(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      event.preventDefault();
      requestPanelClose();
    }

    window.addEventListener("keydown", handleEscapeClose);
    return () => {
      window.removeEventListener("keydown", handleEscapeClose);
    };
  }, [requestPanelClose]);

  function changeActiveTab(tab: TableManagementTabKey) {
    setTabState({
      activeTab: tab,
      syncedInitialTab: initialTab,
    });
    onActiveTabChange?.(tab);
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        aria-label="테이블 관리 패널 닫기"
        className="absolute inset-0 cursor-default bg-slate-950/10"
        onClick={requestPanelClose}
        type="button"
      />
      <aside
        className="absolute left-1/2 top-1/2 flex h-[min(820px,calc(100vh-32px))] w-[min(1040px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-xl"
        onChangeCapture={() => markPanelDirty(activeTab)}
        onInputCapture={() => markPanelDirty(activeTab)}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{currentTable.displayName || currentTable.name}</p>
            {currentTable.displayName ? (
              <p className="mt-1 truncate font-mono text-xs text-text-muted">{currentTable.name}</p>
            ) : null}
          </div>
          <button
            aria-label="닫기"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
            onClick={requestPanelClose}
            type="button"
          >
            <X size={16} aria-hidden />
          </button>
        </header>

        <div className="flex border-b border-border-subtle px-4">
          <TabButton
            active={activeTab === "table"}
            icon={<Table2 size={15} aria-hidden />}
            label="테이블"
            onClick={() => changeActiveTab("table")}
          />
          <TabButton
            active={activeTab === "columns"}
            icon={<Columns3 size={15} aria-hidden />}
            label="컬럼"
            onClick={() => changeActiveTab("columns")}
          />
          <TabButton
            active={activeTab === "constraints"}
            icon={<KeyRound size={15} aria-hidden />}
            label="제약조건"
            onClick={() => changeActiveTab("constraints")}
          />
          <TabButton
            active={activeTab === "relationships"}
            icon={<Link2 size={15} aria-hidden />}
            label="관계"
            onClick={() => changeActiveTab("relationships")}
          />
        </div>

        <div className={`flex min-h-0 flex-1 flex-col p-4 ${activeTab === "columns" || activeTab === "constraints" ? "overflow-hidden" : "overflow-auto"}`}>
          {!canEdit ? (
            <ReadOnlyTab activeTab={activeTab} table={currentTable} />
          ) : activeTab === "table" ? (
            <TableTab
              errorMessage={errorMessage}
              onTableChanged={onTableChanged}
              onTableSaved={setTableDetails}
              onSaved={() => clearPanelDirty("table")}
              returnToBasePath={returnToBasePath}
              table={currentTable}
              updateTableAction={updateTableAction}
            />
          ) : activeTab === "columns" ? (
            <ColumnsTab
              key={`${currentTable.columns.map((column) => column.id).join("|")}:${errorMessage ?? ""}`}
              createColumnsAction={createColumnsAction}
              errorMessage={errorMessage}
              initialAddingColumn={initialAddingColumn}
              initialColumnId={initialColumnId}
              onColumnsChanged={onColumnsChanged}
              onConstraintsChanged={onConstraintsChanged}
              onDirty={() => markPanelDirty("columns")}
              onSaved={() => clearPanelDirty("columns")}
              returnToBasePath={returnToBasePath}
              saveColumnGridAction={saveColumnGridAction}
              table={currentTable}
              projectDbmsType={projectDbmsType}
            />
          ) : activeTab === "constraints" ? (
            <ConstraintsTab
              key={`${currentTable.constraints.map((constraint) => `${constraint.id}:${constraint.name}`).join("|")}:${errorMessage ?? ""}`}
              deleteConstraintAction={deleteConstraintAction}
              errorMessage={errorMessage}
              onConstraintsChanged={onConstraintsChanged}
              onDirty={() => markPanelDirty("constraints")}
              onSaved={() => clearPanelDirty("constraints")}
              returnToBasePath={returnToBasePath}
              saveConstraintAction={saveConstraintAction}
              table={currentTable}
            />
          ) : (
            <RelationshipsTab
              deleteRelationshipAction={deleteRelationshipAction}
              errorMessage={errorMessage}
              onRelationshipDeleted={onRelationshipDeleted}
              table={currentTable}
            />
          )}
        </div>
      </aside>
    </div>
  );
}

function ReadOnlyTab({ activeTab, table }: { activeTab: TableManagementTabKey; table: TableManagementData }) {
  if (activeTab === "columns") {
    return (
      <div className="space-y-3">
        <p className="text-sm font-semibold">컬럼</p>
        <div className="overflow-hidden rounded-md border border-border-subtle">
          {table.columns.length > 0 ? (
            table.columns.map((column, index) => (
              <div
                className="grid grid-cols-[44px_minmax(0,1fr)_88px_88px_96px] items-center gap-2 border-b border-border-subtle px-3 py-2 text-xs last:border-b-0"
                key={column.id}
              >
                <span className="font-mono text-text-muted">{index + 1}</span>
                <span className="truncate font-mono font-semibold">{column.name}</span>
                <span className="truncate text-text-muted">{column.key}</span>
                <span className="truncate text-text-muted">{column.notNull}</span>
                <span className="truncate font-mono text-text-muted">{column.type}</span>
              </div>
            ))
          ) : (
            <p className="px-3 py-8 text-center text-sm text-text-secondary">컬럼이 없습니다.</p>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === "constraints") {
    return (
      <div className="space-y-3">
        <p className="text-sm font-semibold">제약조건</p>
        <div className="space-y-2">
          {table.constraints.length > 0 ? (
            table.constraints.map((constraint) => (
              <div className="rounded-md border border-border-subtle px-3 py-2" key={constraint.id}>
                <p className="truncate font-mono text-xs font-semibold">{constraint.name}</p>
                <p className="mt-1 text-xs text-text-muted">
                  {constraintTypeLabel(constraint.type)} · {constraint.columns.map((column) => column.name).join(", ") || "컬럼 없음"}
                </p>
              </div>
            ))
          ) : (
            <p className="rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-text-secondary">
              등록된 제약조건이 없습니다.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === "relationships") {
    return <RelationshipsTab table={table} />;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <ReadOnlyField label="테이블 이름" value={table.name} />
        <ReadOnlyField label="표시명" value={table.displayName || "없음"} />
        <ReadOnlyField label="보조명" value={table.auxiliaryName || "없음"} />
      </div>
      <ReadOnlyField label="설명" value={table.description || "설명이 없습니다."} />
      <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
        <p className="text-sm font-semibold">관계 요약</p>
        <p className="mt-1 text-xs leading-5 text-text-secondary">{table.relationshipSummary}</p>
      </div>
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-text-secondary">{label}</p>
      <p className="mt-1 rounded-md border border-border-subtle bg-surface-muted px-3 py-2 text-sm">{value}</p>
    </div>
  );
}

function TabButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`relative inline-flex h-11 min-w-20 items-center justify-center gap-2 px-3 text-sm font-semibold transition ${
        active
          ? "text-accent after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent"
          : "text-text-secondary hover:text-text-primary"
      }`}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function TableTab({
  errorMessage,
  onSaved,
  onTableChanged,
  onTableSaved,
  returnToBasePath,
  table,
  updateTableAction,
}: {
  errorMessage?: string;
  onSaved: () => void;
  onTableChanged?: (tableDetails: TableManagementTableDetails) => void;
  onTableSaved: (tableDetails: TableManagementTableDetails) => void;
  returnToBasePath: string;
  table: TableManagementData;
  updateTableAction: TableManagementAction;
}) {
  const { showToast } = useToast();
  const [isSavingTable, setIsSavingTable] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.reportValidity()) {
      return;
    }

    try {
      setIsSavingTable(true);
      const formData = new FormData(form);
      await updateTableAction(formData);
      const nextTableDetails = {
        auxiliaryName: String(formData.get("secondaryName") ?? ""),
        description: String(formData.get("description") ?? ""),
        displayName: String(formData.get("displayName") ?? ""),
        name: String(formData.get("name") ?? ""),
      };

      onTableChanged?.(nextTableDetails);
      onTableSaved(nextTableDetails);
      onSaved();
      showToast("테이블 정보를 저장했습니다.", { variant: "success" });
    } catch (error) {
      void reportProjectDiagnosticLog(table.projectId, error, {
        diagramId: table.diagramId,
        folderId: table.folderId,
        operation: "TABLE_DETAIL_SAVE",
        targetId: table.id,
        targetType: "TABLE",
      });
      showToast(getProjectSaveFailureMessage(error, "테이블 정보를 저장하지 못했습니다."), { variant: "error" });
    } finally {
      setIsSavingTable(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <input name="projectId" type="hidden" value={table.projectId} />
      <input name="folderId" type="hidden" value={table.folderId} />
      <input name="diagramId" type="hidden" value={table.diagramId} />
      <input name="tableId" type="hidden" value={table.id} />
      <input name="returnTo" type="hidden" value={getTableManagementReturnTo(returnToBasePath, table.id, "table")} />
      <input name="panelMode" type="hidden" value="1" />
      {errorMessage ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-text-secondary">테이블 이름</span>
          <input
            className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
            defaultValue={table.name}
            name="name"
            required
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-text-secondary">표시명</span>
          <input
            className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
            defaultValue={table.displayName}
            name="displayName"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-text-secondary">보조명</span>
          <input
            className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
            defaultValue={table.auxiliaryName}
            name="secondaryName"
          />
        </label>
      </div>
      <label className="block">
        <span className="text-xs font-semibold text-text-secondary">설명</span>
        <textarea
          className="mt-1 min-h-24 w-full resize-y rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          defaultValue={table.description}
          name="description"
          placeholder="테이블 설명을 입력하세요."
        />
      </label>
      <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
        <p className="text-sm font-semibold">관계 요약</p>
        <p className="mt-1 text-xs leading-5 text-text-secondary">
          {table.relationshipSummary}
        </p>
      </div>
      <div className="flex justify-end">
        <button
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isSavingTable}
          type="submit"
        >
          {isSavingTable ? <LoaderCircle className="animate-spin" size={14} aria-hidden /> : <Save size={14} aria-hidden />}
          {isSavingTable ? "저장 중" : "테이블 저장"}
        </button>
      </div>
    </form>
  );
}

function ColumnsTab({
  createColumnsAction,
  errorMessage,
  initialAddingColumn,
  initialColumnId,
  onColumnsChanged,
  onConstraintsChanged,
  onDirty,
  onSaved,
  projectDbmsType,
  returnToBasePath,
  saveColumnGridAction,
  table,
}: {
  createColumnsAction: TableManagementAction;
  errorMessage?: string;
  initialAddingColumn: boolean;
  initialColumnId?: string;
  onColumnsChanged?: (columns: TableManagementColumnData[], clickhouseOrderByColumnIds?: string[]) => void;
  onConstraintsChanged?: (constraints: TableManagementConstraintData[]) => void;
  onDirty: () => void;
  onSaved: () => void;
  projectDbmsType: ProjectDbmsType;
  returnToBasePath: string;
  saveColumnGridAction: TableManagementAction;
  table: TableManagementData;
}) {
  const { showToast } = useToast();
  const [newColumnRows, setNewColumnRows] = useState<NewColumnDraftRow[]>(
    initialAddingColumn || Boolean(errorMessage) ? [{ afterColumnId: "", beforeColumnId: "", id: "new-1" }] : [],
  );
  const [focusedNewColumnRowId, setFocusedNewColumnRowId] = useState<string | null>(
    initialAddingColumn || Boolean(errorMessage) ? "new-1" : null,
  );
  const [nextNewColumnRowIndex, setNextNewColumnRowIndex] = useState(initialAddingColumn || Boolean(errorMessage) ? 2 : 1);
  const [selectedColumnState, setSelectedColumnState] = useState<{
    selectedColumnId: string | null;
    syncedInitialColumnId: string | undefined;
  }>({
    selectedColumnId: initialColumnId ?? null,
    syncedInitialColumnId: initialColumnId,
  });
  const [visibleColumns, setVisibleColumns] = useState(table.columns);
  const [savedColumnIds, setSavedColumnIds] = useState(table.columns.map((column) => column.id));
  const [deletedColumnIds, setDeletedColumnIds] = useState<string[]>([]);
  const [dirtyColumnIds, setDirtyColumnIds] = useState<string[]>([]);
  const [clickhouseOrderByColumnIds, setClickhouseOrderByColumnIds] = useState<string[]>(
    table.clickhouseOrderByKeys.map((key) => key.columnId),
  );
  const [savedClickhouseOrderByColumnIds, setSavedClickhouseOrderByColumnIds] = useState<string[]>(
    table.clickhouseOrderByKeys.map((key) => key.columnId),
  );
  const [isSavingColumns, setIsSavingColumns] = useState(false);
  const [draggingColumnId, setDraggingColumnId] = useState<string | null>(null);
  const [draggingNewColumnRowId, setDraggingNewColumnRowId] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);
  const [columnWidths, setColumnWidths] = useState(initialColumnWidths);
  const gridTemplateColumns = getColumnGridTemplate(columnWidths);
  const gridWidth = getColumnGridWidth(columnWidths);
  const typeOptions = getColumnTypeOptions(projectDbmsType);
  const newColumnFormId = `new-column-${table.id}`;
  const columnGridFormId = `column-grid-${table.id}`;
  const isAddingColumn = newColumnRows.length > 0;
  const isClickHouseTable = table.dbmsType === "CLICKHOUSE";
  const isColumnDragActive = Boolean(draggingColumnId || draggingNewColumnRowId);
  let selectedColumnId = selectedColumnState.selectedColumnId;
  if (selectedColumnState.syncedInitialColumnId !== initialColumnId) {
    selectedColumnId = initialColumnId ?? null;
    setSelectedColumnState({
      selectedColumnId,
      syncedInitialColumnId: initialColumnId,
    });
  }
  const selectedColumnIndex = visibleColumns.findIndex((column) => column.id === selectedColumnId);
  const selectedColumn = selectedColumnIndex >= 0 ? visibleColumns[selectedColumnIndex] : null;
  const selectedOrderByColumns = clickhouseOrderByColumnIds
    .map((columnId) => visibleColumns.find((column) => column.id === columnId))
    .filter((column): column is TableManagementColumnData => Boolean(column));
  const visibleColumnIds = visibleColumns.map((column) => column.id);
  const hasPendingColumnOrder = visibleColumnIds.join("|") !== savedColumnIds.join("|");
  const hasPendingColumnValueChanges = dirtyColumnIds.length > 0;
  const hasPendingClickHouseOrderByChanges =
    clickhouseOrderByColumnIds.join("|") !== savedClickhouseOrderByColumnIds.join("|");
  const hasPendingColumnChanges =
    deletedColumnIds.length > 0 ||
    hasPendingColumnOrder ||
    hasPendingColumnValueChanges ||
    hasPendingClickHouseOrderByChanges;

  function selectColumn(columnId: string | null) {
    setSelectedColumnState({
      selectedColumnId: columnId,
      syncedInitialColumnId: initialColumnId,
    });
  }

  function addNewColumnRow() {
    onDirty();
    const nextRow: NewColumnDraftRow = {
      afterColumnId: selectedColumn?.id ?? "",
      beforeColumnId: "",
      id: `new-${nextNewColumnRowIndex}`,
    };

    setNewColumnRows((currentRows) => [...currentRows, nextRow]);
    setNextNewColumnRowIndex((currentIndex) => currentIndex + 1);
    setFocusedNewColumnRowId(nextRow.id);
  }

  function appendNewColumnRowAfterDraft(row: NewColumnDraftRow) {
    onDirty();
    const nextRow: NewColumnDraftRow = {
      afterColumnId: row.afterColumnId,
      beforeColumnId: row.beforeColumnId,
      id: `new-${nextNewColumnRowIndex}`,
    };

    setNewColumnRows((currentRows) => {
      const currentIndex = currentRows.findIndex((currentRow) => currentRow.id === row.id);

      if (currentIndex < 0) {
        return [...currentRows, nextRow];
      }

      const nextRows = [...currentRows];
      nextRows.splice(currentIndex + 1, 0, nextRow);
      return nextRows;
    });
    setNextNewColumnRowIndex((currentIndex) => currentIndex + 1);
    setFocusedNewColumnRowId(nextRow.id);
  }

  async function submitFormById(formId: string) {
    if (isSavingColumns) {
      return;
    }

    const form = document.getElementById(formId);

    if (!(form instanceof HTMLFormElement)) {
      return;
    }

    if (!form.reportValidity()) {
      return;
    }

    const formData = new FormData(form);
    const validationError = validateColumnForm(form, formData, formId);

    if (validationError) {
      showToast(validationError, { variant: "error" });
      return;
    }

    if (formId === newColumnFormId) {
      await handleCreateColumnsAction(formData);
      return;
    }

    await handleSaveColumnGridAction(formData);
  }

  async function handleCreateColumnsAction(formData: FormData) {
    try {
      setIsSavingColumns(true);
      const result = await createColumnsAction(formData);
      const createdColumns = readCreatedColumnsResult(result);
      const savedColumnGridConstraints = readSavedColumnGridConstraintsResult(result);

      if (createdColumns.length > 0) {
        const nextColumns = insertCreatedColumns(visibleColumns, createdColumns);
        setVisibleColumns(nextColumns);
        onColumnsChanged?.(nextColumns);
        setSavedColumnIds((currentColumnIds) => insertCreatedColumnsById(currentColumnIds, createdColumns));
      }
      if (savedColumnGridConstraints) {
        onConstraintsChanged?.(savedColumnGridConstraints);
      }

      const nextRowId = `new-${nextNewColumnRowIndex}`;
      setNewColumnRows([{ afterColumnId: selectedColumn?.id ?? "", beforeColumnId: "", id: nextRowId }]);
      setNextNewColumnRowIndex((currentIndex) => currentIndex + 1);
      setFocusedNewColumnRowId(nextRowId);
      onSaved();
      showToast("신규 컬럼을 저장했습니다.", { variant: "success" });
    } catch (error) {
      void reportProjectDiagnosticLog(table.projectId, error, {
        diagramId: table.diagramId,
        folderId: table.folderId,
        operation: "COLUMN_CREATE",
        targetId: table.id,
        targetType: "TABLE",
      });
      showToast(getProjectSaveFailureMessage(error, "신규 컬럼을 저장하지 못했습니다."), { variant: "error" });
    } finally {
      setIsSavingColumns(false);
    }
  }

  async function handleSaveColumnGridAction(formData: FormData) {
    try {
      setIsSavingColumns(true);
      const result = await saveColumnGridAction(formData);
      const savedColumnGridConstraints = readSavedColumnGridConstraintsResult(result);
      const nextColumns = getSyncedColumnsFromForm(visibleColumns, formData);
      setVisibleColumns(nextColumns);
      onColumnsChanged?.(nextColumns, clickhouseOrderByColumnIds);
      if (savedColumnGridConstraints) {
        onConstraintsChanged?.(savedColumnGridConstraints);
      }
      showToast(getColumnSaveSuccessMessage(formData), { variant: "success" });
      setDeletedColumnIds([]);
      setDirtyColumnIds([]);
      setSavedColumnIds(nextColumns.map((column) => column.id));
      setSavedClickhouseOrderByColumnIds(clickhouseOrderByColumnIds);
      onSaved();
    } catch (error) {
      void reportProjectDiagnosticLog(table.projectId, error, {
        diagramId: table.diagramId,
        folderId: table.folderId,
        operation: "COLUMN_GRID_SAVE",
        targetId: table.id,
        targetType: "TABLE",
      });
      showToast(getProjectSaveFailureMessage(error, "컬럼 정보를 저장하지 못했습니다."), { variant: "error" });
    } finally {
      setIsSavingColumns(false);
    }
  }

  function getColumnSaveSuccessMessage(formData: FormData) {
    if (deletedColumnIds.length > 0) {
      return "컬럼 삭제를 저장했습니다.";
    }

    if (formData.get("updatedColumnId")) {
      return "컬럼 정보를 저장했습니다.";
    }

    return "컬럼 변경사항을 저장했습니다.";
  }

  function getSyncedColumnsFromForm(columns: TableManagementColumnData[], formData: FormData) {
    const updateColumnIds = new Set(
      formData
        .getAll("updatedColumnId")
        .map((columnId) => columnId.toString())
        .filter(Boolean),
    );

    if (updateColumnIds.size === 0) {
      return columns;
    }

    return columns.map((column) =>
      updateColumnIds.has(column.id)
        ? {
            ...column,
            defaultValue: String(formData.get(`defaultValue:${column.id}`) ?? ""),
            description: String(formData.get(`description:${column.id}`) ?? ""),
            displayName: String(formData.get(`displayName:${column.id}`) ?? ""),
            isPrimaryKey: formData.get(`key:${column.id}`) === "PK",
            key: formData.get(`key:${column.id}`) === "PK" ? "PK" : column.key === "PK" ? "-" : column.key,
            length: String(formData.get(`length:${column.id}`) ?? ""),
            name: String(formData.get(`name:${column.id}`) ?? ""),
            notNull: formData.get(`notNull:${column.id}`) === "on" ? "NOT NULL" : "NULL",
            notNullValue: formData.get(`notNull:${column.id}`) === "on",
            scale: String(formData.get(`scale:${column.id}`) ?? ""),
            type: String(formData.get(`type:${column.id}`) ?? ""),
            dbmsAttributes: getClickHouseDbmsAttributesFromForm(column, formData),
          }
        : column,
    );
  }

  function getClickHouseDbmsAttributesFromForm(column: TableManagementColumnData, formData: FormData) {
    const submittedColumnIds = formData
      .getAll("clickhouseAttributeColumnId")
      .map((columnId) => columnId.toString())
      .filter(Boolean);

    if (!submittedColumnIds.includes(column.id)) {
      return column.dbmsAttributes;
    }

    const kinds = formData.getAll(`clickhouseAttributeKind:${column.id}`);
    const expressions = formData.getAll(`clickhouseAttributeExpression:${column.id}`);

    return kinds.flatMap((kindValue, index) => {
      const kind = kindValue.toString().trim();
      const expression = String(expressions[index] ?? "").trim();

      if (!kind || !expression || !clickHouseColumnAttributeKinds.includes(kind as TableManagementColumnDbmsAttributeKind)) {
        return [];
      }

      return [{
        kind: kind as TableManagementColumnDbmsAttributeKind,
        expression,
        sortOrder: index + 1,
      }];
    });
  }

  function moveSelectedColumn(direction: "up" | "down") {
    if (!selectedColumn) {
      return;
    }

    const currentIndex = visibleColumns.findIndex((column) => column.id === selectedColumn.id);
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= visibleColumns.length) {
      return;
    }

    const nextColumns = [...visibleColumns];
    [nextColumns[currentIndex], nextColumns[targetIndex]] = [nextColumns[targetIndex], nextColumns[currentIndex]];

    setVisibleColumns(nextColumns);
    onDirty();
  }

  function moveColumnToTarget(
    columns: TableManagementColumnData[],
    draggedColumnId: string,
    targetColumnId: string,
  ) {
    if (draggedColumnId === targetColumnId) {
      return columns;
    }

    const draggedIndex = columns.findIndex((column) => column.id === draggedColumnId);
    const targetIndex = columns.findIndex((column) => column.id === targetColumnId);

    if (draggedIndex < 0 || targetIndex < 0) {
      return columns;
    }

    const nextColumns = [...columns];
    const [draggedColumn] = nextColumns.splice(draggedIndex, 1);

    if (!draggedColumn) {
      return columns;
    }

    const insertionIndex = draggedIndex < targetIndex ? targetIndex - 1 : targetIndex;
    nextColumns.splice(insertionIndex, 0, draggedColumn);
    return nextColumns;
  }

  function startColumnDrag(columnId: string, event: ReactDragEvent<HTMLButtonElement>) {
    if (isAddingColumn || isSavingColumns) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", columnId);
    setDraggingColumnId(columnId);
    setDragOverColumnId(null);
    selectColumn(columnId);
  }

  function startNewColumnDrag(rowId: string, event: ReactDragEvent<HTMLButtonElement>) {
    if (isSavingColumns) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", rowId);
    setDraggingNewColumnRowId(rowId);
    setDraggingColumnId(null);
    setDragOverColumnId(null);
  }

  function handleColumnDragEnter(columnId: string) {
    if (draggingNewColumnRowId) {
      setDragOverColumnId(columnId);
      return;
    }

    if (!draggingColumnId || draggingColumnId === columnId) {
      setDragOverColumnId(null);
      return;
    }

    setDragOverColumnId(columnId);
  }

  function handleColumnDragOver(event: ReactDragEvent<HTMLDivElement>) {
    if (isSavingColumns) {
      return;
    }

    if (draggingNewColumnRowId) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      return;
    }

    if (!draggingColumnId || isAddingColumn) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function dropColumnOnTarget(columnId: string, event: ReactDragEvent<HTMLDivElement>) {
    if (isSavingColumns) {
      return;
    }

    if (draggingNewColumnRowId) {
      dropNewColumnBeforeColumn(columnId, event);
      return;
    }

    if (!draggingColumnId || isAddingColumn) {
      return;
    }

    event.preventDefault();
    setVisibleColumns((currentColumns) => moveColumnToTarget(currentColumns, draggingColumnId, columnId));
    onDirty();
    selectColumn(draggingColumnId);
    finishColumnDrag();
  }

  function dropNewColumnBeforeColumn(columnId: string, event: ReactDragEvent<HTMLDivElement>) {
    if (!draggingNewColumnRowId || isSavingColumns) {
      return;
    }

    event.preventDefault();
    setNewColumnRows((currentRows) =>
      currentRows.map((row) =>
        row.id === draggingNewColumnRowId
          ? {
              ...row,
              afterColumnId: "",
              beforeColumnId: columnId,
            }
          : row,
      ),
    );
    onDirty();
    finishColumnDrag();
  }

  function finishColumnDrag() {
    setDraggingColumnId(null);
    setDraggingNewColumnRowId(null);
    setDragOverColumnId(null);
  }

  useEffect(() => {
    if (!isColumnDragActive) {
      return;
    }

    function preventExternalColumnDrop(event: DragEvent) {
      event.preventDefault();

      if (event.type === "drop") {
        finishColumnDrag();
      }
    }

    window.addEventListener("dragover", preventExternalColumnDrop);
    window.addEventListener("drop", preventExternalColumnDrop);

    return () => {
      window.removeEventListener("dragover", preventExternalColumnDrop);
      window.removeEventListener("drop", preventExternalColumnDrop);
    };
  }, [isColumnDragActive]);

  function toggleClickHouseOrderByColumn(columnId: string, checked: boolean) {
    setClickhouseOrderByColumnIds((currentColumnIds) => {
      if (checked) {
        return currentColumnIds.includes(columnId) ? currentColumnIds : [...currentColumnIds, columnId];
      }

      return currentColumnIds.filter((currentColumnId) => currentColumnId !== columnId);
    });
    onDirty();
  }

  function moveClickHouseOrderByColumn(columnId: string, direction: -1 | 1) {
    setClickhouseOrderByColumnIds((currentColumnIds) => {
      const currentIndex = currentColumnIds.indexOf(columnId);
      const targetIndex = currentIndex + direction;

      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= currentColumnIds.length) {
        return currentColumnIds;
      }

      const nextColumnIds = [...currentColumnIds];
      [nextColumnIds[currentIndex], nextColumnIds[targetIndex]] = [
        nextColumnIds[targetIndex],
        nextColumnIds[currentIndex],
      ];
      return nextColumnIds;
    });
    onDirty();
  }

  function removeClickHouseOrderByColumn(columnId: string) {
    setClickhouseOrderByColumnIds((currentColumnIds) =>
      currentColumnIds.filter((currentColumnId) => currentColumnId !== columnId),
    );
    onDirty();
  }

  function markSelectedColumnDeleted() {
    if (!selectedColumn) {
      return;
    }

    setDeletedColumnIds((currentColumnIds) =>
      currentColumnIds.includes(selectedColumn.id) ? currentColumnIds : [...currentColumnIds, selectedColumn.id],
    );
    setClickhouseOrderByColumnIds((currentColumnIds) =>
      currentColumnIds.filter((columnId) => columnId !== selectedColumn.id),
    );
    setDirtyColumnIds((currentColumnIds) => currentColumnIds.filter((columnId) => columnId !== selectedColumn.id));
    setVisibleColumns((currentColumns) => currentColumns.filter((column) => column.id !== selectedColumn.id));
    selectColumn(null);
    onDirty();
    showToast("컬럼 삭제가 예약되었습니다. 저장 버튼을 눌러 반영하세요.", { variant: "info" });
  }

  function normalizeColumnName(name: string) {
    return name.trim().toLocaleLowerCase("ko-KR");
  }

  function markColumnDirty(columnId: string) {
    setDirtyColumnIds((currentColumnIds) =>
      currentColumnIds.includes(columnId) ? currentColumnIds : [...currentColumnIds, columnId],
    );
    onDirty();
  }

  function focusFormField(form: HTMLFormElement, fieldName: string) {
    const field = Array.from(form.elements).find(
      (element): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
        (element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement ||
          element instanceof HTMLTextAreaElement) &&
        element.name === fieldName,
    );

    field?.focus();
  }

  function getRequiredColumnFieldValue(formData: FormData, fieldName: string) {
    return String(formData.get(fieldName) ?? "").trim();
  }

  function validateColumnForm(form: HTMLFormElement, formData: FormData, formId: string) {
    if (formId === newColumnFormId) {
      const existingColumnNames = new Set(visibleColumns.map((column) => normalizeColumnName(column.name)));
      const rowIds = formData
        .getAll("rowId")
        .map((rowId) => rowId.toString())
        .filter(Boolean);
      const columnNames = new Set<string>();
      let hasColumnInput = false;

      for (const rowId of rowIds) {
        const name = getRequiredColumnFieldValue(formData, `name:${rowId}`);
        const type = getRequiredColumnFieldValue(formData, `type:${rowId}`);
        const hasMeaningfulInput = Boolean(
          name ||
            String(formData.get(`displayName:${rowId}`) ?? "").trim() ||
            String(formData.get(`length:${rowId}`) ?? "").trim() ||
            String(formData.get(`scale:${rowId}`) ?? "").trim() ||
            String(formData.get(`defaultValue:${rowId}`) ?? "").trim() ||
            String(formData.get(`description:${rowId}`) ?? "").trim() ||
            formData.get(`isPrimaryKey:${rowId}`) === "on",
        );

        if (!hasMeaningfulInput) {
          continue;
        }

        hasColumnInput = true;

        if (!name) {
          focusFormField(form, `name:${rowId}`);
          return "컬럼 Name을 입력하세요.";
        }

        if (!type) {
          focusFormField(form, `type:${rowId}`);
          return "컬럼 Type을 선택하세요.";
        }

        const nameKey = normalizeColumnName(name);

        if (existingColumnNames.has(nameKey) || columnNames.has(nameKey)) {
          focusFormField(form, `name:${rowId}`);
          return "같은 테이블에 이미 사용 중인 컬럼 Name입니다.";
        }

        columnNames.add(nameKey);
      }

      if (!hasColumnInput) {
        focusFormField(form, `name:${rowIds[0] ?? ""}`);
        return "추가할 컬럼 Name을 입력하세요.";
      }

      return null;
    }

    const updateColumnIds = formData
      .getAll("updatedColumnId")
      .map((columnId) => columnId.toString())
      .filter(Boolean);

    if (updateColumnIds.length === 0) {
      return null;
    }

    const columnNames = new Map<string, string>();

    for (const updateColumnId of updateColumnIds) {
      const name = getRequiredColumnFieldValue(formData, `name:${updateColumnId}`);
      const type = getRequiredColumnFieldValue(formData, `type:${updateColumnId}`);

      if (!name) {
        focusFormField(form, `name:${updateColumnId}`);
        return "컬럼 Name을 입력하세요.";
      }

      if (!type) {
        focusFormField(form, `type:${updateColumnId}`);
        return "컬럼 Type을 선택하세요.";
      }

      const nameKey = normalizeColumnName(name);

      if (columnNames.has(nameKey)) {
        focusFormField(form, `name:${updateColumnId}`);
        return "같은 테이블에 이미 사용 중인 컬럼 Name입니다.";
      }

      columnNames.set(nameKey, updateColumnId);
    }

    return null;
  }

  function startColumnResize(key: ColumnWidthKey, event: ReactMouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = columnWidths[key];

    function handleMouseMove(moveEvent: MouseEvent) {
      const nextWidth = Math.min(
        maxColumnWidths[key],
        Math.max(minColumnWidths[key], startWidth + moveEvent.clientX - startX),
      );

      setColumnWidths((currentWidths) => ({
        ...currentWidths,
        [key]: nextWidth,
      }));
    }

    function stopColumnResize() {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopColumnResize);
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", stopColumnResize);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {errorMessage ? <ServerErrorToast message={errorMessage} /> : null}
      <div>
        <div className="flex min-h-9 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-5">컬럼</p>
            <p className="mt-0.5 text-[11px] leading-4 text-text-muted">이름, 표시명, 타입, 기본값과 설명을 한 줄에서 수정합니다.</p>
          </div>
          <div className="flex flex-wrap justify-end gap-1">
            <ColumnOrderButton
              disabled={!selectedColumn || selectedColumnIndex === 0 || isAddingColumn || isSavingColumns}
              icon={<ArrowUp size={13} aria-hidden />}
              label={selectedColumn ? `${selectedColumn.name} 컬럼 위로 이동` : "선택한 컬럼 위로 이동"}
              onClick={() => moveSelectedColumn("up")}
            />
            <ColumnOrderButton
              disabled={!selectedColumn || selectedColumnIndex === visibleColumns.length - 1 || isAddingColumn || isSavingColumns}
              icon={<ArrowDown size={13} aria-hidden />}
              label={selectedColumn ? `${selectedColumn.name} 컬럼 아래로 이동` : "선택한 컬럼 아래로 이동"}
              onClick={() => moveSelectedColumn("down")}
            />
            <button
              aria-label="새 컬럼 입력 행 추가"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm bg-surface-muted text-text-primary hover:bg-accent-muted hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
              disabled={isSavingColumns}
              onClick={addNewColumnRow}
              type="button"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden />
            </button>
            <DeleteColumnButton
              columnName={selectedColumn?.name ?? "선택한"}
              disabled={!selectedColumn || isAddingColumn || isSavingColumns}
              onClick={markSelectedColumnDeleted}
            />
            <button
              aria-label={
                isAddingColumn
                  ? "신규 컬럼 일괄 추가"
                  : selectedColumn
                    ? `${selectedColumn.name} 컬럼 수정 저장`
                    : "컬럼 변경사항 저장"
              }
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm bg-accent text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-35"
              disabled={isSavingColumns || (!selectedColumn && !isAddingColumn && !hasPendingColumnChanges)}
              onClick={() => {
                const formId = isAddingColumn
                  ? newColumnFormId
                  : selectedColumn
                    ? columnGridFormId
                    : hasPendingColumnChanges
                      ? columnGridFormId
                      : null;

                if (formId) {
                  void submitFormById(formId);
                }
              }}
              type="button"
            >
              {isSavingColumns ? <LoaderCircle className="animate-spin" size={13} aria-hidden /> : <Save size={13} aria-hidden />}
            </button>
          </div>
        </div>
      </div>
      <div aria-busy={isSavingColumns} className="min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle pb-4">
        {table.columns.length > 0 || isAddingColumn ? (
          <div style={{ width: gridWidth }}>
            <ColumnGridChangesForm
              deletedColumnIds={deletedColumnIds}
              formId={columnGridFormId}
              clickhouseOrderByColumnIds={clickhouseOrderByColumnIds}
              isClickHouseTable={isClickHouseTable}
              orderedColumnIds={visibleColumns.map((column) => column.id)}
              returnToBasePath={returnToBasePath}
              saveColumnGridAction={handleSaveColumnGridAction}
              table={table}
            />
            <div
              className="grid items-center gap-1.5 border-b border-border-subtle bg-surface-muted px-2 py-1 text-[12px] font-semibold text-text-secondary"
              style={{ gridTemplateColumns }}
            >
              {columnHeaderConfig.map((column) => (
                <ResizableHeaderCell
                  key={column.key}
                  label={column.label}
                  onResizeStart={(event) => startColumnResize(column.key, event)}
                  required={column.required}
                />
              ))}
            </div>
            {isAddingColumn ? (
              <NewColumnForm
                createColumnsAction={handleCreateColumnsAction}
                formId={newColumnFormId}
                returnToBasePath={returnToBasePath}
                rows={newColumnRows}
                table={table}
              />
            ) : null}
            {visibleColumns.map((column, index) => (
              <div key={column.id}>
                {newColumnRows
                  .filter((row) => row.beforeColumnId === column.id)
                  .map((row) => (
                    <NewColumnInputRow
                      autoFocus={row.id === focusedNewColumnRowId}
                      formId={newColumnFormId}
                      gridTemplateColumns={gridTemplateColumns}
                      isDragging={draggingNewColumnRowId === row.id}
                      key={row.id}
                      onAppendAfter={() => appendNewColumnRowAfterDraft(row)}
                      onDirty={onDirty}
                      onDragEnd={finishColumnDrag}
                      onDragStart={(event) => startNewColumnDrag(row.id, event)}
                      onRemove={() => setNewColumnRows((currentRows) => currentRows.filter((currentRow) => currentRow.id !== row.id))}
                      projectDbmsType={projectDbmsType}
                      row={row}
                      typeOptions={typeOptions}
                    />
                  ))}
                <ExistingColumnRow
                  column={column}
                  gridTemplateColumns={gridTemplateColumns}
                  index={index}
                  isDragDisabled={isAddingColumn || isSavingColumns}
                  isDragging={draggingColumnId === column.id}
                  isDragOver={dragOverColumnId === column.id}
                  isSelected={selectedColumnId === column.id}
                  onDragEnd={finishColumnDrag}
                  onDragEnter={() => handleColumnDragEnter(column.id)}
                  onDragOver={handleColumnDragOver}
                  onDrop={(event) => dropColumnOnTarget(column.id, event)}
                  onDragStart={(event) => startColumnDrag(column.id, event)}
                  onSelect={() => selectColumn(column.id)}
                  isDirty={dirtyColumnIds.includes(column.id)}
                  onMarkDirty={() => markColumnDirty(column.id)}
                  gridFormId={columnGridFormId}
                  isClickHouseOrderByColumn={clickhouseOrderByColumnIds.includes(column.id)}
                  isClickHouseTable={isClickHouseTable}
                  onToggleClickHouseOrderByColumn={(checked) => toggleClickHouseOrderByColumn(column.id, checked)}
                  typeOptions={typeOptions}
                  projectDbmsType={projectDbmsType}
                />
                {newColumnRows
                  .filter((row) => row.afterColumnId === column.id && !row.beforeColumnId)
                  .map((row) => (
                    <NewColumnInputRow
                      autoFocus={row.id === focusedNewColumnRowId}
                      formId={newColumnFormId}
                      gridTemplateColumns={gridTemplateColumns}
                      isDragging={draggingNewColumnRowId === row.id}
                      key={row.id}
                      onAppendAfter={() => appendNewColumnRowAfterDraft(row)}
                      onDirty={onDirty}
                      onDragEnd={finishColumnDrag}
                      onDragStart={(event) => startNewColumnDrag(row.id, event)}
                      onRemove={() => setNewColumnRows((currentRows) => currentRows.filter((currentRow) => currentRow.id !== row.id))}
                      projectDbmsType={projectDbmsType}
                      row={row}
                      typeOptions={typeOptions}
                    />
                  ))}
              </div>
            ))}
            {newColumnRows
              .filter((row) => !row.beforeColumnId && !visibleColumns.some((column) => column.id === row.afterColumnId))
              .map((row) => (
                <NewColumnInputRow
                  autoFocus={row.id === focusedNewColumnRowId}
                  formId={newColumnFormId}
                  gridTemplateColumns={gridTemplateColumns}
                  isDragging={draggingNewColumnRowId === row.id}
                  key={row.id}
                  onAppendAfter={() => appendNewColumnRowAfterDraft(row)}
                  onDirty={onDirty}
                  onDragEnd={finishColumnDrag}
                  onDragStart={(event) => startNewColumnDrag(row.id, event)}
                  onRemove={() => setNewColumnRows((currentRows) => currentRows.filter((currentRow) => currentRow.id !== row.id))}
                  projectDbmsType={projectDbmsType}
                  row={row}
                  typeOptions={typeOptions}
                />
              ))}
          </div>
        ) : (
          <div className="px-3 py-8 text-center">
            <p className="text-sm font-semibold">컬럼이 없습니다.</p>
            <p className="mt-1 text-xs leading-5 text-text-secondary">
              {table.displayName} 테이블에 추가된 컬럼이 아직 없습니다.
            </p>
          </div>
        )}
      </div>
      {isClickHouseTable ? (
        <section className="shrink-0 rounded-md border border-border-subtle bg-surface-muted/40 p-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-text-secondary">Order By</p>
            {selectedOrderByColumns.length === 0 ? (
              <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 font-mono text-[11px] text-text-muted">
                tuple()
              </span>
            ) : (
              <span className="text-[11px] text-text-muted">{selectedOrderByColumns.length}개 컬럼</span>
            )}
          </div>
          <div className="mt-2 space-y-1">
            {selectedOrderByColumns.length > 0 ? (
              selectedOrderByColumns.map((column, index) => (
                <div
                  className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-surface px-2 py-1"
                  key={column.id}
                >
                  <span className="min-w-0 truncate font-mono text-xs">
                    {index + 1}. {column.name}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    <ColumnOrderButton
                      disabled={index === 0 || isSavingColumns}
                      icon={<ArrowUp size={12} aria-hidden />}
                      label={`${column.name} Order By 위로 이동`}
                      onClick={() => moveClickHouseOrderByColumn(column.id, -1)}
                    />
                    <ColumnOrderButton
                      disabled={index === selectedOrderByColumns.length - 1 || isSavingColumns}
                      icon={<ArrowDown size={12} aria-hidden />}
                      label={`${column.name} Order By 아래로 이동`}
                      onClick={() => moveClickHouseOrderByColumn(column.id, 1)}
                    />
                    <button
                      aria-label={`${column.name} Order By 제거`}
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
                      disabled={isSavingColumns}
                      onClick={() => removeClickHouseOrderByColumn(column.id)}
                      type="button"
                    >
                      <X size={12} aria-hidden />
                    </button>
                  </span>
                </div>
              ))
            ) : (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-2 py-2 text-xs font-semibold text-amber-800">
                정렬 키가 없어 DDL은 ORDER BY tuple()로 생성됩니다.
              </p>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}

type ConstraintDraft = {
  columnIds: string[];
  name: string;
  type: TableManagementConstraintType;
};

type ConstraintColumnDropSide = "before" | "after";

function ConstraintsTab({
  deleteConstraintAction,
  errorMessage,
  onConstraintsChanged,
  onDirty,
  onSaved,
  returnToBasePath,
  saveConstraintAction,
  table,
}: {
  deleteConstraintAction: TableManagementAction;
  errorMessage?: string;
  onConstraintsChanged?: (constraints: TableManagementConstraintData[]) => void;
  onDirty: () => void;
  onSaved: () => void;
  returnToBasePath: string;
  saveConstraintAction: TableManagementAction;
  table: TableManagementData;
}) {
  const { showToast } = useToast();
  const [constraints, setConstraints] = useState(table.constraints);
  const [selectedConstraintId, setSelectedConstraintId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ConstraintDraft>(() => createConstraintDraft(null));
  const [isSavingConstraint, setIsSavingConstraint] = useState(false);
  const [deletingConstraintId, setDeletingConstraintId] = useState<string | null>(null);
  const [draggingConstraintColumnId, setDraggingConstraintColumnId] = useState<string | null>(null);
  const [dragOverConstraintColumnId, setDragOverConstraintColumnId] = useState<string | null>(null);
  const [dragOverConstraintColumnDropSide, setDragOverConstraintColumnDropSide] = useState<ConstraintColumnDropSide>("before");
  const selectedConstraint = constraints.find((constraint) => constraint.id === selectedConstraintId) ?? null;
  const identifierConstraints = constraints.filter((constraint) => constraint.type === "PRIMARY_KEY" || constraint.type === "UNIQUE");
  const indexConstraints = constraints.filter((constraint) => constraint.type === "INDEX");
  const isDeletingConstraint = isSavingConstraint || deletingConstraintId !== null;
  const isPrimaryKeyReadonly = draft.type === "PRIMARY_KEY";
  const constraintFormId = `constraint-${table.id}`;
  const selectedColumnNames = draft.columnIds
    .map((columnId) => table.columns.find((column) => column.id === columnId)?.name)
    .filter((name): name is string => Boolean(name));
  const currentTable = {
    ...table,
    constraints,
  };
  const previewName = buildConstraintNamePreview(currentTable, draft.type, selectedColumnNames, selectedConstraint);

  function selectConstraint(constraint: TableManagementConstraintData) {
    setSelectedConstraintId(constraint.id);
    setDraft(createConstraintDraft(constraint));
  }

  function startNewConstraint() {
    setSelectedConstraintId(null);
    setDraft(createConstraintDraft(null));
    onDirty();
  }

  function updateDraftColumn(columnId: string, checked: boolean) {
    onDirty();
    setDraft((currentDraft) => {
      if (checked) {
        return currentDraft.columnIds.includes(columnId)
          ? currentDraft
          : {
              ...currentDraft,
              columnIds: [...currentDraft.columnIds, columnId],
            };
      }

      return {
        ...currentDraft,
        columnIds: currentDraft.columnIds.filter((currentColumnId) => currentColumnId !== columnId),
      };
    });
  }

  function moveDraftColumn(columnId: string, direction: "up" | "down") {
    onDirty();
    setDraft((currentDraft) => {
      const currentIndex = currentDraft.columnIds.indexOf(columnId);
      const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= currentDraft.columnIds.length) {
        return currentDraft;
      }

      const nextColumnIds = [...currentDraft.columnIds];
      [nextColumnIds[currentIndex], nextColumnIds[targetIndex]] = [nextColumnIds[targetIndex], nextColumnIds[currentIndex]];

      return {
        ...currentDraft,
        columnIds: nextColumnIds,
      };
    });
  }

  function moveDraftColumnToTarget(
    columnIds: string[],
    draggedColumnId: string,
    targetColumnId: string,
    dropSide: ConstraintColumnDropSide,
  ) {
    if (draggedColumnId === targetColumnId) {
      return columnIds;
    }

    const draggedIndex = columnIds.indexOf(draggedColumnId);
    const targetIndex = columnIds.indexOf(targetColumnId);

    if (draggedIndex < 0 || targetIndex < 0) {
      return columnIds;
    }

    const nextColumnIds = [...columnIds];
    const [draggedColumn] = nextColumnIds.splice(draggedIndex, 1);

    if (!draggedColumn) {
      return columnIds;
    }

    const targetIndexAfterRemoval = nextColumnIds.indexOf(targetColumnId);

    if (targetIndexAfterRemoval < 0) {
      return columnIds;
    }

    const insertionIndex = dropSide === "after" ? targetIndexAfterRemoval + 1 : targetIndexAfterRemoval;
    nextColumnIds.splice(insertionIndex, 0, draggedColumn);
    return nextColumnIds;
  }

  function getConstraintColumnDropSide(event: ReactDragEvent<HTMLDivElement>): ConstraintColumnDropSide {
    const rowBounds = event.currentTarget.getBoundingClientRect();
    return event.clientY - rowBounds.top > rowBounds.height / 2 ? "after" : "before";
  }

  function startConstraintColumnDrag(columnId: string, event: ReactDragEvent<HTMLButtonElement>) {
    if (isSavingConstraint) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", columnId);
    setDraggingConstraintColumnId(columnId);
    setDragOverConstraintColumnId(null);
    setDragOverConstraintColumnDropSide("before");
  }

  function handleConstraintColumnDragEnter(columnId: string, event: ReactDragEvent<HTMLDivElement>) {
    if (!draggingConstraintColumnId || draggingConstraintColumnId === columnId) {
      setDragOverConstraintColumnId(null);
      return;
    }

    setDragOverConstraintColumnId(columnId);
    setDragOverConstraintColumnDropSide(getConstraintColumnDropSide(event));
  }

  function handleConstraintColumnDragOver(columnId: string, event: ReactDragEvent<HTMLDivElement>) {
    if (!draggingConstraintColumnId || isSavingConstraint) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";

    if (draggingConstraintColumnId === columnId) {
      setDragOverConstraintColumnId(null);
      return;
    }

    setDragOverConstraintColumnId(columnId);
    setDragOverConstraintColumnDropSide(getConstraintColumnDropSide(event));
  }

  function dropConstraintColumnOnTarget(columnId: string, event: ReactDragEvent<HTMLDivElement>) {
    if (!draggingConstraintColumnId || isSavingConstraint) {
      return;
    }

    event.preventDefault();
    setDraft((currentDraft) => ({
      ...currentDraft,
      columnIds: moveDraftColumnToTarget(currentDraft.columnIds, draggingConstraintColumnId, columnId, dragOverConstraintColumnDropSide),
    }));
    onDirty();
    finishConstraintColumnDrag();
  }

  function finishConstraintColumnDrag() {
    setDraggingConstraintColumnId(null);
    setDragOverConstraintColumnId(null);
    setDragOverConstraintColumnDropSide("before");
  }

  async function submitConstraint() {
    if (isSavingConstraint) {
      return;
    }

    if (draft.columnIds.length === 0) {
      showToast("제약조건에 포함할 컬럼을 선택하세요.", { variant: "error" });
      return;
    }

    const hasAnotherPrimaryKey = constraints.some(
      (constraint) => constraint.type === "PRIMARY_KEY" && constraint.id !== selectedConstraintId,
    );
    if (draft.type === "PRIMARY_KEY" && hasAnotherPrimaryKey) {
      showToast("테이블에는 PK 제약조건을 하나만 만들 수 있습니다.", { variant: "error" });
      return;
    }

    const form = document.getElementById(constraintFormId);
    if (!(form instanceof HTMLFormElement)) {
      return;
    }

    if (!form.reportValidity()) {
      return;
    }

    const formData = new FormData(form);
    formData.set("panelMode", "1");

    try {
      setIsSavingConstraint(true);
      const result = await saveConstraintAction(formData);
      const savedConstraint = readSavedConstraintResult(result);

      if (savedConstraint) {
        const nextConstraints = upsertConstraint(constraints, savedConstraint);
        setConstraints(nextConstraints);
        onConstraintsChanged?.(nextConstraints);
        setSelectedConstraintId(savedConstraint.id);
        setDraft(createConstraintDraft(savedConstraint));
      }

      onSaved();
      showToast(selectedConstraint ? "제약조건을 저장했습니다." : "제약조건을 추가했습니다.", { variant: "success" });
    } catch (error) {
      void reportProjectDiagnosticLog(table.projectId, error, {
        diagramId: table.diagramId,
        folderId: table.folderId,
        operation: "CONSTRAINT_SAVE",
        targetId: table.id,
        targetType: "TABLE",
      });
      showToast(getProjectSaveFailureMessage(error, "제약조건을 저장하지 못했습니다."), { variant: "error" });
    } finally {
      setIsSavingConstraint(false);
    }
  }

  async function deleteConstraint(constraint: TableManagementConstraintData) {
    if (isDeletingConstraint || constraint.type === "PRIMARY_KEY") {
      return;
    }

    const formData = new FormData();
    formData.set("projectId", table.projectId);
    formData.set("folderId", table.folderId);
    formData.set("diagramId", table.diagramId);
    formData.set("tableId", table.id);
    formData.set("constraintId", constraint.id);
    formData.set("returnTo", getTableManagementReturnTo(returnToBasePath, table.id, "constraints"));
    formData.set("panelMode", "1");

    try {
      setDeletingConstraintId(constraint.id);
      await deleteConstraintAction(formData);
      const nextConstraints = constraints.filter((currentConstraint) => currentConstraint.id !== constraint.id);
      setConstraints(nextConstraints);
      onConstraintsChanged?.(nextConstraints);
      if (selectedConstraintId === constraint.id) {
        setSelectedConstraintId(null);
        setDraft(createConstraintDraft(null));
      }
      onSaved();
      showToast("제약조건을 삭제했습니다.", { variant: "success" });
    } catch (error) {
      void reportProjectDiagnosticLog(table.projectId, error, {
        diagramId: table.diagramId,
        folderId: table.folderId,
        operation: "CONSTRAINT_DELETE",
        targetId: constraint.id,
        targetType: "CONSTRAINT",
      });
      showToast(getProjectSaveFailureMessage(error, "제약조건을 삭제하지 못했습니다."), { variant: "error" });
    } finally {
      setDeletingConstraintId(null);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {errorMessage ? <ServerErrorToast message={errorMessage} /> : null}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">제약조건</p>
          <p className="mt-1 text-xs text-text-secondary">PK/UK/INDEX 제약조건을 확인하고 관리합니다.</p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            aria-label="새 제약조건 추가"
            className="inline-flex size-8 items-center justify-center rounded-md bg-surface-muted text-text-primary hover:bg-accent-muted hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
            disabled={isSavingConstraint || isDeletingConstraint}
            onClick={startNewConstraint}
            type="button"
          >
            <Plus size={16} strokeWidth={2.5} aria-hidden />
          </button>
          <button
            aria-label="제약조건 저장"
            className="inline-flex size-8 items-center justify-center rounded-md bg-accent text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-35"
            disabled={isSavingConstraint || isDeletingConstraint}
            onClick={() => void submitConstraint()}
            type="button"
          >
            {isSavingConstraint ? <LoaderCircle className="animate-spin" size={14} aria-hidden /> : <Save size={14} aria-hidden />}
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(260px,300px)_minmax(0,1fr)]">
        <div className="min-h-0 overflow-auto rounded-md border border-border-subtle bg-surface">
          <ConstraintListSection
            constraints={identifierConstraints}
            emptyLabel="PK/UK 없음"
            isDeletingConstraint={isDeletingConstraint}
            onDeleteConstraint={deleteConstraint}
            onSelect={selectConstraint}
            selectedConstraintId={selectedConstraintId}
            showTypeBadge
            title="Identifier"
          />
          <ConstraintListSection
            constraints={indexConstraints}
            emptyLabel="INDEX 없음"
            isDeletingConstraint={isDeletingConstraint}
            onDeleteConstraint={deleteConstraint}
            onSelect={selectConstraint}
            selectedConstraintId={selectedConstraintId}
            title="Index"
          />
        </div>

        <form className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3 rounded-md border border-border-subtle bg-surface-muted/40 p-3" id={constraintFormId}>
          <input name="projectId" type="hidden" value={table.projectId} />
          <input name="folderId" type="hidden" value={table.folderId} />
          <input name="diagramId" type="hidden" value={table.diagramId} />
          <input name="tableId" type="hidden" value={table.id} />
          <input name="returnTo" type="hidden" value={getTableManagementReturnTo(returnToBasePath, table.id, "constraints")} />
          <input name="panelMode" type="hidden" value="1" />
          {selectedConstraint ? <input name="constraintId" type="hidden" value={selectedConstraint.id} /> : null}
          {isPrimaryKeyReadonly ? <input name="type" type="hidden" value={draft.type} /> : null}
          {isPrimaryKeyReadonly ? <input name="name" type="hidden" value={draft.name} /> : null}
          {draft.columnIds.map((columnId) => (
            <input key={columnId} name="columnIds" type="hidden" value={columnId} />
          ))}

          <div className="grid gap-2 sm:grid-cols-[132px_minmax(0,1fr)]">
            <label className="block">
              <span className="text-xs font-semibold text-text-secondary">Type</span>
              <select
                className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-2 text-sm outline-none focus:border-accent"
                disabled={isPrimaryKeyReadonly}
                name="type"
                onChange={(event) =>
                  setDraft((currentDraft) => ({
                    ...currentDraft,
                    type: event.target.value as TableManagementConstraintType,
                  }))
                }
                value={draft.type}
              >
                {isPrimaryKeyReadonly ? <option value="PRIMARY_KEY">PK</option> : null}
                <option value="UNIQUE">UK</option>
                <option value="INDEX">INDEX</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-text-secondary">Name</span>
              <input
                className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 font-mono text-sm outline-none focus:border-accent"
                disabled={isPrimaryKeyReadonly}
                name="name"
                onChange={(event) =>
                  setDraft((currentDraft) => ({
                    ...currentDraft,
                    name: event.target.value,
                  }))
                }
                placeholder={previewName}
                value={draft.name}
              />
            </label>
          </div>

          <div className="grid min-h-0 gap-3 lg:grid-cols-2">
            <div className="flex min-h-0 flex-col">
              <p className="text-xs font-semibold text-text-secondary">포함 컬럼</p>
              <div className="mt-2 flex min-h-0 flex-1 flex-col gap-1 overflow-auto rounded-md border border-border-subtle bg-surface p-2">
                {table.columns.map((column) => (
                  <label className="flex items-center justify-between gap-2 rounded px-1 py-1 text-xs hover:bg-surface-muted" key={column.id}>
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <input
                        checked={draft.columnIds.includes(column.id)}
                        className="size-4 accent-[var(--accent)]"
                        disabled={isPrimaryKeyReadonly}
                        onChange={(event) => updateDraftColumn(column.id, event.target.checked)}
                        type="checkbox"
                      />
                      <span className="truncate font-mono">{column.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-text-muted">{column.displayName}</span>
                  </label>
                ))}
                {table.columns.length === 0 ? <p className="px-1 py-2 text-xs text-text-muted">선택할 컬럼이 없습니다.</p> : null}
              </div>
            </div>

            <div className="flex min-h-0 flex-col">
              <p className="text-xs font-semibold text-text-secondary">컬럼 순서</p>
              <div className="mt-2 min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle bg-surface">
                {draft.columnIds.length > 0 ? (
                  draft.columnIds.map((columnId, index) => {
                    const column = table.columns.find((currentColumn) => currentColumn.id === columnId);
                    const isDragInsertionTarget = dragOverConstraintColumnId === columnId && draggingConstraintColumnId !== columnId;

                    return (
                      <div
                        className={`relative flex items-center justify-between gap-2 border-b border-border-subtle px-2 py-1.5 last:border-b-0 ${
                          draggingConstraintColumnId === columnId
                            ? "bg-accent-muted/60 opacity-80"
                            : isDragInsertionTarget
                              ? `bg-accent-muted/20 ${
                                  dragOverConstraintColumnDropSide === "before"
                                    ? "before:absolute before:left-2 before:right-2 before:top-0 before:h-0.5 before:rounded-full before:bg-accent"
                                    : "after:absolute after:bottom-0 after:left-2 after:right-2 after:h-0.5 after:rounded-full after:bg-accent"
                                }`
                              : ""
                        }`}
                        key={columnId}
                        onDragEnter={(event) => handleConstraintColumnDragEnter(columnId, event)}
                        onDragOver={(event) => handleConstraintColumnDragOver(columnId, event)}
                        onDrop={(event) => dropConstraintColumnOnTarget(columnId, event)}
                      >
                        <span className="inline-flex min-w-0 items-center gap-2">
                          <button
                            aria-label={`${column?.name ?? "선택 컬럼"} 순서 드래그`}
                            className="inline-flex size-6 shrink-0 cursor-grab items-center justify-center rounded-sm text-text-muted hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
                            draggable={!isSavingConstraint}
                            onDragEnd={finishConstraintColumnDrag}
                            onDragStart={(event) => startConstraintColumnDrag(columnId, event)}
                            type="button"
                          >
                            <GripVertical size={13} aria-hidden />
                          </button>
                          <span className="min-w-0 truncate font-mono text-xs">
                            {index + 1}. {column?.name ?? "알 수 없는 컬럼"}
                          </span>
                        </span>
                        <span className="flex shrink-0 gap-1">
                          <ColumnOrderButton
                            disabled={index === 0 || isSavingConstraint}
                            icon={<ArrowUp size={12} aria-hidden />}
                            label={`${column?.name ?? "선택 컬럼"} 위로 이동`}
                            onClick={() => moveDraftColumn(columnId, "up")}
                          />
                          <ColumnOrderButton
                            disabled={index === draft.columnIds.length - 1 || isSavingConstraint}
                            icon={<ArrowDown size={12} aria-hidden />}
                            label={`${column?.name ?? "선택 컬럼"} 아래로 이동`}
                            onClick={() => moveDraftColumn(columnId, "down")}
                          />
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="px-3 py-4 text-xs text-text-muted">포함 컬럼을 선택하면 순서를 조정할 수 있습니다.</p>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function RelationshipsTab({
  deleteRelationshipAction,
  errorMessage,
  onRelationshipDeleted,
  table,
}: {
  deleteRelationshipAction?: TableManagementAction;
  errorMessage?: string;
  onRelationshipDeleted?: (relationshipId: string) => void | Promise<void>;
  table: TableManagementData;
}) {
  const { showToast } = useToast();
  const [isSavingRelationship, setIsSavingRelationship] = useState(false);
  const [deletedRelationshipIds, setDeletedRelationshipIds] = useState<string[]>([]);
  const relationships = table.relationships.filter((relationship) => !deletedRelationshipIds.includes(relationship.id));
  const visibleRelationships: TableManagementRelationshipData[] = getTableRelationshipsForTable(relationships, table.id);
  const canDeleteRelationships = Boolean(deleteRelationshipAction);
  const relationshipReturnTo = getTableManagementReturnTo(`/projects/${table.projectId}?folderId=${table.folderId}`, table.id, "relationships");

  async function deleteRelationship(relationship: TableManagementRelationshipData) {
    if (!deleteRelationshipAction || isSavingRelationship) {
      return;
    }

    const formData = new FormData();
    formData.set("projectId", table.projectId);
    formData.set("folderId", table.folderId);
    formData.set("relationshipId", relationship.id);
    formData.set("returnTo", relationshipReturnTo);
    formData.set("panelMode", "1");

    try {
      setIsSavingRelationship(true);
      await deleteRelationshipAction(formData);
      setDeletedRelationshipIds((currentRelationshipIds) => [...currentRelationshipIds, relationship.id]);
      await onRelationshipDeleted?.(relationship.id);
      showToast("관계를 삭제했습니다.", { variant: "success" });
    } catch (error) {
      void reportProjectDiagnosticLog(table.projectId, error, {
        diagramId: table.diagramId,
        folderId: table.folderId,
        operation: "RELATIONSHIP_DELETE",
        targetId: relationship.id,
        targetType: "RELATIONSHIP",
      });
      showToast(getProjectSaveFailureMessage(error, "관계를 삭제하지 못했습니다."), { variant: "error" });
    } finally {
      setIsSavingRelationship(false);
    }
  }

  return (
    <div className="space-y-4">
      {errorMessage ? <ServerErrorToast message={errorMessage} /> : null}
      <div>
        <p className="text-sm font-semibold">관계</p>
        <p className="mt-1 text-xs text-text-secondary">선택한 테이블과 연결된 외래키 관계를 확인하고 관리합니다.</p>
      </div>

      <div className="space-y-2">
        {visibleRelationships.length > 0 ? (
          visibleRelationships.map((relationship) => {
            const foreignKeyLabel = getRelationshipEndpointLabel(
              relationship.foreignKeyTable.name,
              relationship.foreignKeyTable.displayName,
              relationship.foreignKeyColumn.name,
            );
            const referencedLabel = getRelationshipEndpointLabel(
              relationship.referencedTable.name,
              relationship.referencedTable.displayName,
              relationship.referencedColumn.name,
            );

            return (
              <div className="rounded-md border border-border-subtle px-3 py-2" key={relationship.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      <span className="mr-2 inline-flex rounded-full border border-border-subtle bg-surface-muted px-1.5 py-0.5 text-[10px] text-text-secondary">
                        {getRelationshipCardinalityLabel(relationship.relationshipType)}
                      </span>
                      {foreignKeyLabel.name}
                      {foreignKeyLabel.display ? (
                        <span className="ml-1 font-normal text-text-muted">({foreignKeyLabel.display})</span>
                      ) : null}
                    </p>
                    <p className="mt-1 truncate text-xs text-text-muted">
                      → {referencedLabel.name}
                      {referencedLabel.display ? <span className="ml-1">({referencedLabel.display})</span> : null}
                    </p>
                  </div>
                  {canDeleteRelationships ? (
                    <button
                      aria-label="관계 삭제"
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:border-border-subtle disabled:bg-surface disabled:text-text-muted disabled:opacity-45"
                      disabled={isSavingRelationship}
                      onClick={() => void deleteRelationship(relationship)}
                      title="관계 삭제"
                      type="button"
                    >
                      <Trash2 size={14} aria-hidden />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        ) : (
          <p className="rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-text-secondary">
            연결된 관계가 없습니다.
          </p>
        )}
      </div>
    </div>
  );
}

function upsertConstraint(
  constraints: TableManagementConstraintData[],
  savedConstraint: TableManagementConstraintData,
) {
  const exists = constraints.some((constraint) => constraint.id === savedConstraint.id);
  return exists
    ? constraints.map((constraint) => (constraint.id === savedConstraint.id ? savedConstraint : constraint))
    : [...constraints, savedConstraint];
}

function createConstraintDraft(constraint: TableManagementConstraintData | null): ConstraintDraft {
  if (!constraint) {
    return {
      columnIds: [],
      name: "",
      type: "INDEX",
    };
  }

  return {
    columnIds: constraint.columns.map((column) => column.id),
    name: constraint.nameSource === "MANUAL" ? constraint.name : "",
    type: constraint.type,
  };
}

function readCreatedColumnsResult(result: unknown): CreatedColumnResult[] {
  if (!result || typeof result !== "object" || !("createdColumns" in result)) {
    return [];
  }

  const createdColumns = (result as { createdColumns?: unknown }).createdColumns;
  return Array.isArray(createdColumns) ? (createdColumns as CreatedColumnResult[]) : [];
}

function readSavedColumnGridConstraintsResult(result: unknown): TableManagementConstraintData[] | null {
  if (!result || typeof result !== "object" || !("constraints" in result)) {
    return null;
  }

  const constraints = (result as { constraints?: unknown }).constraints;
  return Array.isArray(constraints) ? (constraints as TableManagementConstraintData[]) : null;
}

function readSavedConstraintResult(result: unknown): TableManagementConstraintData | null {
  if (!result || typeof result !== "object" || !("constraint" in result)) {
    return null;
  }

  const constraint = (result as { constraint?: unknown }).constraint;
  return constraint && typeof constraint === "object" ? (constraint as TableManagementConstraintData) : null;
}

function getRelationshipEndpointLabel(tableName: string, tableDisplayName: string, columnName: string) {
  const name = `${tableName}.${columnName}`;
  const normalizedDisplayName = tableDisplayName.trim();

  return {
    display: normalizedDisplayName && normalizedDisplayName !== tableName ? normalizedDisplayName : "",
    name,
  };
}

function insertCreatedColumns(
  currentColumns: TableManagementColumnData[],
  createdColumns: CreatedColumnResult[],
) {
  return insertCreatedColumnsById(currentColumns.map((column) => column.id), createdColumns)
    .map((columnId) => currentColumns.find((column) => column.id === columnId) ?? createdColumns.find((column) => column.id === columnId))
    .filter((column): column is TableManagementColumnData => Boolean(column));
}

function insertCreatedColumnsById(currentColumnIds: string[], createdColumns: CreatedColumnResult[]) {
  const nextColumnIds = [...currentColumnIds];
  const pendingAtEnd: string[] = [];

  for (const column of createdColumns) {
    const insertBeforeColumnId = column.insertBeforeColumnId ?? "";
    const beforeIndex = insertBeforeColumnId ? nextColumnIds.indexOf(insertBeforeColumnId) : -1;

    if (beforeIndex >= 0) {
      nextColumnIds.splice(beforeIndex, 0, column.id);
      continue;
    }

    const insertAfterColumnId = column.insertAfterColumnId ?? "";
    const targetIndex = insertAfterColumnId ? nextColumnIds.indexOf(insertAfterColumnId) : -1;

    if (targetIndex >= 0) {
      nextColumnIds.splice(targetIndex + 1, 0, column.id);
    } else {
      pendingAtEnd.push(column.id);
    }
  }

  return [...nextColumnIds, ...pendingAtEnd];
}

function ConstraintListSection({
  constraints,
  emptyLabel,
  isDeletingConstraint,
  onDeleteConstraint,
  onSelect,
  selectedConstraintId,
  showTypeBadge = false,
  title,
}: {
  constraints: TableManagementConstraintData[];
  emptyLabel: string;
  isDeletingConstraint: boolean;
  onDeleteConstraint: (constraint: TableManagementConstraintData) => void | Promise<void>;
  onSelect: (constraint: TableManagementConstraintData) => void;
  selectedConstraintId: string | null;
  showTypeBadge?: boolean;
  title: string;
}) {
  return (
    <section className="border-b border-border-subtle last:border-b-0">
      <div className="flex h-8 items-center justify-between bg-surface-muted px-3 text-[11px] font-semibold uppercase text-text-secondary">
        <span>{title}</span>
        <span>{constraints.length}</span>
      </div>
      {constraints.length > 0 ? (
        constraints.map((constraint) => {
          const isPrimaryKey = constraint.type === "PRIMARY_KEY";

          return (
            <div
              className={`grid grid-cols-[minmax(0,1fr)_40px] items-stretch border-t border-border-subtle ${
                selectedConstraintId === constraint.id ? "bg-accent-muted/40 shadow-[inset_2px_0_0_var(--accent)]" : "hover:bg-surface-muted/60"
              }`}
              key={constraint.id}
            >
              <button
                className="min-w-0 px-3 py-2 text-left"
                onClick={() => onSelect(constraint)}
                type="button"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-semibold">{constraint.name}</span>
                  {showTypeBadge ? (
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${constraintTypeBadgeClassName(constraint.type)}`}>
                      {constraintTypeLabel(constraint.type)}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block truncate text-xs text-text-muted">
                  {constraint.columns.map((column) => column.name).join(", ") || "컬럼 없음"}
                </span>
              </button>
              <button
                aria-label={`${constraint.name} 제약조건 삭제`}
                className="m-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:border-border-subtle disabled:bg-surface disabled:text-text-muted disabled:opacity-45"
                disabled={isPrimaryKey || isDeletingConstraint}
                onClick={() => void onDeleteConstraint(constraint)}
                title={isPrimaryKey ? "PK는 컬럼 탭의 Key 체크박스에서 해제하세요." : "제약조건 삭제"}
                type="button"
              >
                <Trash2 size={13} aria-hidden />
              </button>
            </div>
          );
        })
      ) : (
        <div className="border-t border-border-subtle px-3 py-4 text-center text-xs text-text-muted">{emptyLabel}</div>
      )}
    </section>
  );
}

function buildConstraintNamePreview(
  table: TableManagementData,
  type: TableManagementConstraintType,
  columnNames: string[],
  selectedConstraint: TableManagementConstraintData | null,
) {
  const rule = table.constraintNamingRules.find((namingRule) => namingRule.type === type);
  const separator = rule?.separator || "_";
  const prefix = rule?.prefix || (type === "PRIMARY_KEY" ? "PK" : type === "UNIQUE" ? "UK" : "IDX");
  const format = rule?.format || (
    type === "PRIMARY_KEY"
      ? [prefix, "${TABLE}"].filter(Boolean).join(separator)
      : type === "UNIQUE"
        ? [prefix, "${TABLE}", "${COLUMNS}"].filter(Boolean).join(separator)
        : [prefix, "${TABLE}", "${N:02d}"].filter(Boolean).join(separator)
  );

  const existingIndexConstraints = table.constraints.filter((constraint) => constraint.type === "INDEX");
  const selectedIndexPosition = selectedConstraint?.type === "INDEX"
    ? existingIndexConstraints.findIndex((constraint) => constraint.id === selectedConstraint.id) + 1
    : 0;
  const indexNumber = selectedIndexPosition > 0 ? selectedIndexPosition : existingIndexConstraints.length + 1;

  return format
    .replaceAll("${TABLE}", table.name)
    .replaceAll("${COLUMNS}", columnNames.join(separator))
    .replaceAll("${N:02d}", String(indexNumber).padStart(2, "0"));
}

function constraintTypeLabel(type: TableManagementConstraintType) {
  if (type === "PRIMARY_KEY") {
    return "PK";
  }

  if (type === "UNIQUE") {
    return "UK";
  }

  return "INDEX";
}

function constraintTypeBadgeClassName(type: TableManagementConstraintType) {
  if (type === "PRIMARY_KEY") {
    return "bg-blue-100 text-blue-700 ring-1 ring-blue-200";
  }

  if (type === "UNIQUE") {
    return "bg-amber-100 text-amber-700 ring-1 ring-amber-200";
  }

  return "bg-surface-muted text-text-secondary";
}

function ServerErrorToast({ message }: { message: string }) {
  const { showToast } = useToast();

  useEffect(() => {
    showToast(message, { variant: "error" });
  }, [message, showToast]);

  return null;
}

function getTableManagementReturnTo(
  basePath: string,
  tableId: string,
  tab: TableManagementTabKey,
  adding = false,
) {
  const separator = basePath.includes("?") ? "&" : "?";
  const addingQuery = adding ? "&adding=1" : "";

  return `${basePath}${separator}tableId=${tableId}&tab=${tab}${addingQuery}`;
}

function ColumnGridChangesForm({
  clickhouseOrderByColumnIds,
  deletedColumnIds,
  formId,
  isClickHouseTable,
  orderedColumnIds,
  returnToBasePath,
  saveColumnGridAction,
  table,
}: {
  clickhouseOrderByColumnIds: string[];
  deletedColumnIds: string[];
  formId: string;
  isClickHouseTable: boolean;
  orderedColumnIds: string[];
  returnToBasePath: string;
  saveColumnGridAction: TableManagementAction;
  table: TableManagementData;
}) {
  return (
    <form
      action={async (formData) => {
        await saveColumnGridAction(formData);
      }}
      id={formId}
      onSubmit={(event) => event.preventDefault()}
    >
      <ColumnGridChangesFields
        clickhouseOrderByColumnIds={clickhouseOrderByColumnIds}
        deletedColumnIds={deletedColumnIds}
        isClickHouseTable={isClickHouseTable}
        orderedColumnIds={orderedColumnIds}
        returnToBasePath={returnToBasePath}
        table={table}
      />
      <input name="panelMode" type="hidden" value="1" />
    </form>
  );
}

function ColumnGridChangesFields({
  clickhouseOrderByColumnIds,
  deletedColumnIds,
  isClickHouseTable,
  orderedColumnIds,
  returnToBasePath,
  table,
}: {
  clickhouseOrderByColumnIds: string[];
  deletedColumnIds: string[];
  isClickHouseTable: boolean;
  orderedColumnIds: string[];
  returnToBasePath: string;
  table: TableManagementData;
}) {
  return (
    <>
      <input name="projectId" type="hidden" value={table.projectId} />
      <input name="folderId" type="hidden" value={table.folderId} />
      <input name="diagramId" type="hidden" value={table.diagramId} />
      <input name="tableId" type="hidden" value={table.id} />
      <input name="returnTo" type="hidden" value={getTableManagementReturnTo(returnToBasePath, table.id, "columns")} />
      {orderedColumnIds.map((columnId) => (
        <input key={columnId} name="columnOrder" type="hidden" value={columnId} />
      ))}
      {deletedColumnIds.map((columnId) => (
        <input key={columnId} name="deletedColumnId" type="hidden" value={columnId} />
      ))}
      {isClickHouseTable
        ? clickhouseOrderByColumnIds.map((columnId) => (
            <input key={columnId} name="clickhouseOrderByColumnId" type="hidden" value={columnId} />
          ))
        : null}
    </>
  );
}

function ResizableHeaderCell({
  label,
  onResizeStart,
  required = false,
}: {
  label: string;
  onResizeStart: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  required?: boolean;
}) {
  return (
    <span className="relative min-w-0 pr-2">
      <span className="block truncate">
        {label}
        {required ? <span className="ml-0.5 text-red-600" aria-hidden>*</span> : null}
      </span>
      <button
        aria-label={`${label} 열 너비 조절`}
        className="absolute -right-1 top-1/2 h-5 w-2 -translate-y-1/2 cursor-col-resize rounded hover:bg-accent focus:bg-accent focus:outline-none"
        onMouseDown={onResizeStart}
        type="button"
      />
    </span>
  );
}

function NewColumnForm({
  createColumnsAction,
  formId,
  returnToBasePath,
  rows,
  table,
}: {
  createColumnsAction: TableManagementAction;
  formId: string;
  returnToBasePath: string;
  rows: NewColumnDraftRow[];
  table: TableManagementData;
}) {
  return (
    <form
      action={async (formData) => {
        await createColumnsAction(formData);
      }}
      id={formId}
      onSubmit={(event) => event.preventDefault()}
    >
      <input name="projectId" type="hidden" value={table.projectId} />
      <input name="folderId" type="hidden" value={table.folderId} />
      <input name="diagramId" type="hidden" value={table.diagramId} />
      <input name="tableId" type="hidden" value={table.id} />
      <input name="returnTo" type="hidden" value={getTableManagementReturnTo(returnToBasePath, table.id, "columns", true)} />
      <input name="panelMode" type="hidden" value="1" />
      {rows.map((row) => (
        <span key={row.id}>
          <input name={`insertAfterColumnId:${row.id}`} type="hidden" value={row.afterColumnId} />
          <input name={`insertBeforeColumnId:${row.id}`} type="hidden" value={row.beforeColumnId} />
        </span>
      ))}
    </form>
  );
}

function ColumnTypeSelect({
  ariaLabel,
  className,
  defaultValue,
  formId,
  includeUnsupportedOption = false,
  name,
  onValueChange,
  projectDbmsType,
  typeOptions,
}: {
  ariaLabel: string;
  className: string;
  defaultValue: string;
  formId: string;
  includeUnsupportedOption?: boolean;
  name: string;
  onValueChange?: () => void;
  projectDbmsType: ProjectDbmsType;
  typeOptions: ReturnType<typeof getColumnTypeOptions>;
}) {
  const parsedTemplateValue = projectDbmsType === "CLICKHOUSE" ? parseColumnTypeTemplateValue(defaultValue) : null;
  const initialSelectedType = parsedTemplateValue?.templateType ?? defaultValue;
  const initialInnerType =
    parsedTemplateValue?.innerType ?? getColumnTypeTemplateInnerOptions(initialSelectedType)[0]?.value ?? "String";
  const [selectedType, setSelectedType] = useState(initialSelectedType);
  const [isTypeListOpen, setIsTypeListOpen] = useState(false);
  const [typeSearchTerm, setTypeSearchTerm] = useState("");
  const [activeTypeOptionIndex, setActiveTypeOptionIndex] = useState(0);
  const [typeListboxPosition, setTypeListboxPosition] = useState<{
    left: number;
    maxHeight: number;
    top: number;
    width: number;
  } | null>(null);
  const [innerType, setInnerType] = useState(initialInnerType);
  const typeInputRef = useRef<HTMLInputElement | null>(null);
  const typeListboxId = useId();
  const availableTypeOptions = useMemo(() => {
    if (!includeUnsupportedOption) {
      return typeOptions;
    }

    const hasDefaultType = typeOptions.some((option) => option.value === defaultValue);
    return hasDefaultType ? typeOptions : [{ label: `${defaultValue} (지원 목록 밖)`, value: defaultValue }, ...typeOptions];
  }, [defaultValue, includeUnsupportedOption, typeOptions]);
  const filteredTypeOptions = useMemo(() => {
    const query = typeSearchTerm.trim().toLowerCase();

    if (!query) {
      return availableTypeOptions;
    }

    return availableTypeOptions.filter((option) => {
      const label = option.label.toLowerCase();
      const value = option.value.toLowerCase();
      return label.includes(query) || value.includes(query);
    });
  }, [availableTypeOptions, typeSearchTerm]);
  const innerTypeOptions = getColumnTypeTemplateInnerOptions(selectedType);
  const isTemplateType = projectDbmsType === "CLICKHOUSE" && isColumnTypeTemplate(selectedType);
  const resolvedTypeValue = isTemplateType ? buildColumnTypeValue(selectedType, innerType) : selectedType;
  const typeListbox =
    isTypeListOpen && typeListboxPosition ? (
      <div
        className="fixed z-[70] overflow-auto rounded-md border border-border-subtle bg-surface py-1 text-[11px] shadow-lg"
        id={typeListboxId}
        role="listbox"
        style={{
          left: typeListboxPosition.left,
          maxHeight: typeListboxPosition.maxHeight,
          top: typeListboxPosition.top,
          width: typeListboxPosition.width,
        }}
      >
        {filteredTypeOptions.length > 0 ? (
          filteredTypeOptions.map((option, index) => (
            <button
              aria-selected={index === activeTypeOptionIndex}
              className={`block w-full truncate px-2 py-1 text-left font-mono hover:bg-accent-muted hover:text-accent ${
                index === activeTypeOptionIndex ? "bg-accent-muted text-accent" : "text-text-primary"
              }`}
              key={`${projectDbmsType}:${option.value}`}
              onMouseDown={(event) => {
                event.preventDefault();
                selectType(option.value);
                setTypeSearchTerm("");
                setIsTypeListOpen(false);
              }}
              onMouseEnter={() => setActiveTypeOptionIndex(index)}
              role="option"
              type="button"
            >
              {option.label}
            </button>
          ))
        ) : (
          <p className="px-2 py-1 text-text-muted">일치하는 타입 없음</p>
        )}
      </div>
    ) : null;

  function updateTypeListboxPosition() {
    const inputElement = typeInputRef.current;

    if (!inputElement) {
      return;
    }

    const rect = inputElement.getBoundingClientRect();
    const listboxGap = 2;
    const preferredMaxHeight = 280;
    const spaceBelow = window.innerHeight - rect.bottom - listboxGap - 8;
    const spaceAbove = rect.top - listboxGap - 8;
    const shouldOpenAbove = spaceBelow < preferredMaxHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(72, Math.min(preferredMaxHeight, shouldOpenAbove ? spaceAbove : spaceBelow));

    setTypeListboxPosition({
      left: rect.left,
      maxHeight,
      top: shouldOpenAbove ? rect.top - listboxGap - maxHeight : rect.bottom + listboxGap,
      width: rect.width,
    });
  }

  function openTypeListbox() {
    updateTypeListboxPosition();
    setIsTypeListOpen(true);
  }

  function selectType(nextType: string) {
    const nextInnerOptions = getColumnTypeTemplateInnerOptions(nextType);

    setSelectedType(nextType);
    onValueChange?.();
    if (nextInnerOptions.length > 0 && !nextInnerOptions.some((option) => option.value === innerType)) {
      setInnerType(nextInnerOptions[0]?.value ?? "String");
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <input form={formId} name={name} type="hidden" value={resolvedTypeValue} />
      <div className="relative">
        <input
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-controls={typeListboxId}
          aria-expanded={isTypeListOpen}
          autoComplete="off"
          className={`h-6 w-full appearance-none rounded-sm border px-1.5 py-0.5 pr-5 text-[11px] outline-none ${className}`}
          ref={typeInputRef}
          value={selectedType}
          onBlur={() => {
            setIsTypeListOpen(false);
            setTypeSearchTerm("");
          }}
          onChange={(event) => {
            setTypeSearchTerm(event.target.value);
            setActiveTypeOptionIndex(0);
            selectType(event.target.value);
            openTypeListbox();
          }}
          onFocus={() => {
            setTypeSearchTerm("");
            setActiveTypeOptionIndex(0);
            openTypeListbox();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsTypeListOpen(false);
              return;
            }

            if (event.key === "ArrowDown") {
              event.preventDefault();
              openTypeListbox();
              setActiveTypeOptionIndex((currentIndex) => Math.min(currentIndex + 1, Math.max(filteredTypeOptions.length - 1, 0)));
              return;
            }

            if (event.key === "ArrowUp") {
              event.preventDefault();
              openTypeListbox();
              setActiveTypeOptionIndex((currentIndex) => Math.max(currentIndex - 1, 0));
              return;
            }

            if (event.key === "Enter" && isTypeListOpen && filteredTypeOptions.length > 0) {
              event.preventDefault();
              const option = filteredTypeOptions[activeTypeOptionIndex] ?? filteredTypeOptions[0];
              selectType(option.value);
              setTypeSearchTerm("");
              setIsTypeListOpen(false);
            }
          }}
          placeholder="Type"
          role="combobox"
        />
        <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-text-muted" size={11} aria-hidden />
        {typeListbox && typeof document !== "undefined" ? createPortal(typeListbox, document.body) : null}
      </div>
      {isTemplateType ? (
        <div className="relative">
          <select
            aria-label={`${ariaLabel} Inner Type`}
            className={`h-6 w-full appearance-none rounded-sm border px-1.5 py-0.5 pr-5 font-mono text-[11px] outline-none ${className}`}
            value={innerType}
            onChange={(event) => {
              setInnerType(event.target.value);
              onValueChange?.();
            }}
          >
            {innerTypeOptions.map((option) => (
              <option key={`${selectedType}:${option.value}`} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-text-muted" size={11} aria-hidden />
        </div>
      ) : null}
    </div>
  );
}

function NewColumnInputRow({
  autoFocus,
  formId,
  gridTemplateColumns,
  isDragging,
  onAppendAfter,
  onDirty,
  onDragEnd,
  onDragStart,
  onRemove,
  projectDbmsType,
  row,
  typeOptions,
}: {
  autoFocus: boolean;
  formId: string;
  gridTemplateColumns: string;
  isDragging: boolean;
  onAppendAfter: () => void;
  onDirty: () => void;
  onDragEnd: () => void;
  onDragStart: (event: ReactDragEvent<HTMLButtonElement>) => void;
  onRemove: () => void;
  projectDbmsType: ProjectDbmsType;
  row: NewColumnDraftRow;
  typeOptions: ReturnType<typeof getColumnTypeOptions>;
}) {
  const [isPrimaryKey, setIsPrimaryKey] = useState(false);
  const [isNotNull, setIsNotNull] = useState(false);
  const defaultType = getDefaultColumnType(projectDbmsType);

  function handleSequentialInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) {
      return;
    }

    const nameInput = event.currentTarget.form?.elements.namedItem(`name:${row.id}`);
    event.preventDefault();

    if (!(nameInput instanceof HTMLInputElement) || nameInput.value.trim() === "") {
      return;
    }

    onAppendAfter();
  }

  return (
    <>
      <input form={formId} name="rowId" type="hidden" value={row.id} />
      <div
        className={`grid items-start gap-1.5 border-b border-l-2 border-b-border-subtle border-l-accent bg-accent-muted/30 px-2 py-1 ${
          isDragging ? "opacity-70" : ""
        }`}
        style={{ gridTemplateColumns }}
      >
        <div className="flex h-6 items-center gap-1">
          <button
            aria-label={`${row.id} 신규 컬럼 순서 드래그`}
            className="inline-flex size-4 items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35 enabled:cursor-grab enabled:active:cursor-grabbing"
            draggable
            onDragEnd={onDragEnd}
            onDragStart={onDragStart}
            type="button"
          >
            <GripVertical size={11} aria-hidden />
          </button>
          <button
            aria-label="신규 컬럼 입력 행 제거"
            className="group inline-flex size-5 shrink-0 items-center justify-center rounded-sm border border-accent/30 bg-surface text-[10px] font-semibold text-accent hover:border-red-300 hover:bg-red-50 hover:text-red-700 focus-visible:border-red-300 focus-visible:bg-red-50 focus-visible:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-200"
            onClick={onRemove}
            title="신규 컬럼 입력 행 제거"
            type="button"
          >
            <span className="group-hover:hidden group-focus-visible:hidden">N</span>
            <span className="hidden group-hover:block group-focus-visible:block">
              <X size={10} aria-hidden />
            </span>
          </button>
        </div>
        <input
          aria-label="Name"
          className="h-6 w-full rounded-sm border border-border-subtle bg-surface px-1.5 font-mono text-[11px] outline-none focus:border-accent"
          autoFocus={autoFocus}
          form={formId}
          name={`name:${row.id}`}
          onKeyDown={handleSequentialInputKeyDown}
          placeholder="Name *"
        />
        <input
          aria-label="Display Name"
          className="h-6 w-full rounded-sm border border-border-subtle bg-surface px-1.5 text-[11px] outline-none focus:border-accent"
          form={formId}
          name={`displayName:${row.id}`}
          onKeyDown={handleSequentialInputKeyDown}
          placeholder="프로모션 ID"
        />
        {isPrimaryKey ? <input form={formId} name={`isPrimaryKey:${row.id}`} type="hidden" value="on" /> : null}
        <label className="grid h-6 w-full place-items-center self-start">
          <span className="sr-only">Key</span>
          <input
            checked={isPrimaryKey}
            className="column-grid-checkbox"
            form={formId}
            name={`key:${row.id}`}
            onChange={(event) => {
              setIsPrimaryKey(event.target.checked);
              if (event.target.checked) {
                setIsNotNull(true);
              }
            }}
            type="checkbox"
            value="PK"
          />
        </label>
        <label className="grid h-6 w-full place-items-center self-start">
          <span className="sr-only">Not Null</span>
          {isNotNull ? <input form={formId} name={`notNull:${row.id}`} type="hidden" value="on" /> : null}
          <input
            checked={isNotNull}
            className="column-grid-checkbox"
            form={formId}
            onChange={(event) => setIsNotNull(event.target.checked)}
            type="checkbox"
          />
        </label>
        <ColumnTypeSelect
          ariaLabel="Type"
          className="border-border-subtle bg-surface focus:border-accent"
          defaultValue={defaultType}
          formId={formId}
          name={`type:${row.id}`}
          onValueChange={onDirty}
          projectDbmsType={projectDbmsType}
          typeOptions={typeOptions}
        />
        <input
          aria-label="Length"
          className="column-grid-number-input h-6 w-full rounded-sm border border-border-subtle bg-surface px-1.5 font-mono text-[11px] outline-none focus:border-accent"
          form={formId}
          min={0}
          name={`length:${row.id}`}
          onKeyDown={handleSequentialInputKeyDown}
          placeholder="Length"
          type="number"
        />
        <input
          aria-label="Scale"
          className="column-grid-number-input h-6 w-full rounded-sm border border-border-subtle bg-surface px-1.5 font-mono text-[11px] outline-none focus:border-accent"
          form={formId}
          min={0}
          name={`scale:${row.id}`}
          onKeyDown={handleSequentialInputKeyDown}
          placeholder="Scale"
          type="number"
        />
        <input
          aria-label="Default"
          className="h-6 w-full rounded-sm border border-border-subtle bg-surface px-1.5 font-mono text-[11px] outline-none focus:border-accent"
          form={formId}
          name={`defaultValue:${row.id}`}
          onKeyDown={handleSequentialInputKeyDown}
          placeholder="Default"
        />
        <input
          aria-label="Comment"
          className="h-6 w-full rounded-sm border border-border-subtle bg-surface px-1.5 text-[11px] outline-none focus:border-accent"
          form={formId}
          name={`description:${row.id}`}
          onKeyDown={handleSequentialInputKeyDown}
          placeholder="Comment"
        />
      </div>
    </>
  );
}

function ExistingColumnRow({
  column,
  gridFormId,
  gridTemplateColumns,
  index,
  isDragDisabled,
  isDirty,
  isDragging,
  isDragOver,
  isClickHouseOrderByColumn,
  isClickHouseTable,
  isSelected,
  onDragEnd,
  onDragEnter,
  onDragOver,
  onDragStart,
  onDrop,
  onMarkDirty,
  onSelect,
  onToggleClickHouseOrderByColumn,
  projectDbmsType,
  typeOptions,
}: {
  column: TableManagementData["columns"][number];
  gridFormId: string;
  gridTemplateColumns: string;
  index: number;
  isDragDisabled: boolean;
  isDirty: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  isClickHouseOrderByColumn: boolean;
  isClickHouseTable: boolean;
  isSelected: boolean;
  onDragEnd: () => void;
  onDragEnter: () => void;
  onDragOver: (event: ReactDragEvent<HTMLDivElement>) => void;
  onDragStart: (event: ReactDragEvent<HTMLButtonElement>) => void;
  onDrop: (event: ReactDragEvent<HTMLDivElement>) => void;
  onMarkDirty: () => void;
  onSelect: () => void;
  onToggleClickHouseOrderByColumn: (checked: boolean) => void;
  projectDbmsType: ProjectDbmsType;
  typeOptions: ReturnType<typeof getColumnTypeOptions>;
}) {
  const [isPrimaryKey, setIsPrimaryKey] = useState(column.key === "PK");
  const [isNotNull, setIsNotNull] = useState(column.notNullValue);
  const hasAllowedCurrentType = isColumnTypeAllowed(projectDbmsType, column.type);

  return (
    <>
      {isDirty ? <input form={gridFormId} name="updatedColumnId" type="hidden" value={column.id} /> : null}
      <div
        className={`grid cursor-pointer items-start gap-1.5 border-b px-2 py-1 last:border-b-0 ${
          isDragging
            ? "border-b-border-subtle bg-accent-muted/50 opacity-70"
            : isDragOver
              ? "border-b-accent bg-accent-muted/40 shadow-[inset_0_2px_0_var(--accent)]"
              : isSelected
                ? "border-b-border-subtle bg-accent-muted/30 shadow-[inset_2px_0_0_var(--accent)]"
                : "border-b-border-subtle hover:bg-surface-muted/60"
        }`}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onChangeCapture={onMarkDirty}
        onClick={onSelect}
        style={{ gridTemplateColumns }}
      >
        <span className="flex h-6 items-center gap-1 font-mono text-[11px] text-text-muted">
          <button
            aria-label={`${column.name} 컬럼 순서 드래그`}
            className="inline-flex size-4 items-center justify-center rounded text-text-muted hover:bg-surface hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35 enabled:cursor-grab enabled:active:cursor-grabbing"
            disabled={isDragDisabled}
            draggable={!isDragDisabled}
            onClick={(event) => event.stopPropagation()}
            onDragEnd={onDragEnd}
            onDragStart={onDragStart}
            type="button"
          >
            <GripVertical size={11} aria-hidden />
          </button>
          {index + 1}
        </span>
        <input
          aria-label={`${column.name} Name`}
          className="h-6 w-full rounded-sm border border-transparent bg-transparent px-1.5 font-mono text-[11px] font-semibold outline-none hover:border-border-subtle hover:bg-surface-muted focus:border-accent focus:bg-surface"
          defaultValue={column.name}
          form={gridFormId}
          name={`name:${column.id}`}
          required
        />
        <input
          aria-label={`${column.name} Display Name`}
          className="h-6 w-full rounded-sm border border-transparent bg-transparent px-1.5 text-[11px] outline-none hover:border-border-subtle hover:bg-surface-muted focus:border-accent focus:bg-surface"
          defaultValue={column.displayName}
          form={gridFormId}
          name={`displayName:${column.id}`}
        />
        <input form={gridFormId} name={`originalKey:${column.id}`} type="hidden" value={column.key} />
        {isPrimaryKey ? <input form={gridFormId} name={`isPrimaryKey:${column.id}`} type="hidden" value="on" /> : null}
        <label className="grid h-6 w-full place-items-center self-start">
          <span className="sr-only">{column.name} Key</span>
          <input
            checked={isPrimaryKey}
            className="column-grid-checkbox"
            form={gridFormId}
            name={`key:${column.id}`}
            onChange={(event) => {
              setIsPrimaryKey(event.target.checked);
              if (event.target.checked) {
                setIsNotNull(true);
              }
            }}
            type="checkbox"
            value="PK"
          />
        </label>
        <label className="grid h-6 w-full place-items-center self-start">
          <span className="sr-only">{column.name} Not Null</span>
          {isNotNull ? <input form={gridFormId} name={`notNull:${column.id}`} type="hidden" value="on" /> : null}
          <input
            checked={isNotNull}
            className="column-grid-checkbox"
            form={gridFormId}
            onChange={(event) => setIsNotNull(event.target.checked)}
            type="checkbox"
          />
        </label>
        <ColumnTypeSelect
          ariaLabel={`${column.name} Type`}
          className="border-transparent bg-transparent hover:border-border-subtle hover:bg-surface-muted focus:border-accent focus:bg-surface"
          defaultValue={column.type}
          formId={gridFormId}
          includeUnsupportedOption={!hasAllowedCurrentType}
          name={`type:${column.id}`}
          onValueChange={onMarkDirty}
          projectDbmsType={projectDbmsType}
          typeOptions={typeOptions}
        />
        <input
          aria-label={`${column.name} Length`}
          className="column-grid-number-input h-6 w-full rounded-sm border border-transparent bg-transparent px-1.5 font-mono text-[11px] outline-none hover:border-border-subtle hover:bg-surface-muted focus:border-accent focus:bg-surface"
          defaultValue={column.length}
          form={gridFormId}
          min={0}
          name={`length:${column.id}`}
          type="number"
        />
        <input
          aria-label={`${column.name} Scale`}
          className="column-grid-number-input h-6 w-full rounded-sm border border-transparent bg-transparent px-1.5 font-mono text-[11px] outline-none hover:border-border-subtle hover:bg-surface-muted focus:border-accent focus:bg-surface"
          defaultValue={column.scale}
          form={gridFormId}
          min={0}
          name={`scale:${column.id}`}
          type="number"
        />
        <input
          aria-label={`${column.name} Default`}
          className="h-6 w-full rounded-sm border border-transparent bg-transparent px-1.5 font-mono text-[11px] outline-none hover:border-border-subtle hover:bg-surface-muted focus:border-accent focus:bg-surface"
          defaultValue={column.defaultValue}
          form={gridFormId}
          name={`defaultValue:${column.id}`}
        />
        <input
          aria-label={`${column.name} Comment`}
          className="h-6 w-full rounded-sm border border-transparent bg-transparent px-1.5 text-[11px] outline-none hover:border-border-subtle hover:bg-surface-muted focus:border-accent focus:bg-surface"
          defaultValue={column.description}
          form={gridFormId}
          name={`description:${column.id}`}
        />
      </div>
      {isClickHouseTable && isSelected ? (
        <div className="space-y-3 border-b border-border-subtle bg-surface-muted/40 px-3 py-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-text-secondary">
            <input
              checked={isClickHouseOrderByColumn}
              className="size-4 accent-[var(--accent)]"
              disabled={isDragDisabled}
              onChange={(event) => onToggleClickHouseOrderByColumn(event.target.checked)}
              type="checkbox"
            />
            Order By 포함
          </label>
          <ClickHouseColumnAttributeFields column={column} formId={gridFormId} onMarkDirty={onMarkDirty} />
        </div>
      ) : null}
    </>
  );
}

function ClickHouseColumnAttributeFields({
  column,
  formId,
  onMarkDirty,
}: {
  column: TableManagementData["columns"][number];
  formId: string;
  onMarkDirty: () => void;
}) {
  const [removedAttributes, setRemovedAttributes] = useState<{
    ids: string[];
    signature: string;
  }>({ ids: [], signature: "" });
  const dbmsAttributes = column.dbmsAttributes ?? [];
  const dbmsAttributeSignature = dbmsAttributes
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((attribute) => `${attribute.kind}:${attribute.expression}:${attribute.sortOrder}`)
    .join("|");
  const removedAttributeIdSet = new Set(
    removedAttributes.signature === dbmsAttributeSignature ? removedAttributes.ids : [],
  );

  const attributeRows = [
    ...dbmsAttributes
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((attribute, index) => ({
        id: `${column.id}:${attribute.kind}:${index}`,
        kind: attribute.kind,
        expression: attribute.expression,
        isPersisted: true,
        sortOrder: index + 1,
      }))
      .filter((attribute) => !removedAttributeIdSet.has(attribute.id)),
    {
      id: `${column.id}:new:${dbmsAttributeSignature}`,
      kind: "" as const,
      expression: "",
      isPersisted: false,
      sortOrder: dbmsAttributes.length + 1,
    },
  ];

  function removeAttribute(attributeId: string) {
    setRemovedAttributes((current) => {
      const currentIds = current.signature === dbmsAttributeSignature ? current.ids : [];

      return {
        ids: currentIds.includes(attributeId) ? currentIds : [...currentIds, attributeId],
        signature: dbmsAttributeSignature,
      };
    });
    onMarkDirty();
  }

  return (
    <div className="space-y-1.5" onChangeCapture={onMarkDirty} onInputCapture={onMarkDirty}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-text-secondary">ClickHouse 추가 속성</p>
        <span className="text-[11px] text-text-muted">DEFAULT는 기본값 입력을 사용</span>
      </div>
      <input form={formId} name="clickhouseAttributeColumnId" type="hidden" value={column.id} />
      <div className="space-y-1">
        {attributeRows.map((attribute) => (
          <div key={attribute.id} className="grid grid-cols-[132px_minmax(0,1fr)_28px] gap-2">
            <select
              aria-label={`${column.name} ClickHouse 추가 속성 종류`}
              className="h-7 rounded-sm border border-border-subtle bg-surface px-2 text-[11px] text-text-primary"
              defaultValue={attribute.kind}
              form={formId}
              name={`clickhouseAttributeKind:${column.id}`}
            >
              <option value="">속성 선택</option>
              {clickHouseColumnAttributeKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
            <input
              aria-label={`${column.name} ClickHouse 추가 속성 표현식`}
              className="h-7 rounded-sm border border-border-subtle bg-surface px-2 font-mono text-[11px] text-text-primary outline-none focus:border-accent"
              defaultValue={attribute.expression}
              form={formId}
              name={`clickhouseAttributeExpression:${column.id}`}
              placeholder="toDate(event_time)"
            />
            <input
              form={formId}
              name={`clickhouseAttributeSortOrder:${column.id}`}
              type="hidden"
              value={attribute.sortOrder}
            />
            {attribute.isPersisted ? (
              <button
                aria-label={`${column.name} ${attribute.kind} 추가 속성 삭제`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-border-subtle text-text-muted transition hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                onClick={() => removeAttribute(attribute.id)}
                title="추가 속성 삭제"
                type="button"
              >
                <Trash2 size={12} aria-hidden />
              </button>
            ) : (
              <span aria-hidden />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ColumnOrderButton({
  disabled,
  icon,
  label,
  onClick,
}: {
  disabled: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {icon}
    </button>
  );
}

function DeleteColumnButton({
  columnName,
  disabled = false,
  onClick,
}: {
  columnName: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={`${columnName} 컬럼 삭제`}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:border-border-subtle disabled:bg-surface disabled:text-text-muted disabled:opacity-45"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Trash2 size={13} aria-hidden />
    </button>
  );
}

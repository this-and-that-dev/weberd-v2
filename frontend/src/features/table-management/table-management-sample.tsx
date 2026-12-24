"use client";

import { PanelRightOpen } from "lucide-react";
import { useState } from "react";

import { TableManagementPanel } from "./table-management-panel";
import type { TableManagementAction, TableManagementData, TableManagementTabKey } from "./table-management-types";

export type TableManagementSampleData = TableManagementData;

export function TableManagementSample({
  createColumnsAction,
  deleteConstraintAction,
  errorMessage,
  folderName,
  initialAddingColumn = false,
  initialSelectedTableId,
  initialTab = "table",
  saveColumnGridAction,
  saveConstraintAction,
  tables,
  updateTableAction,
}: {
  createColumnsAction: TableManagementAction;
  deleteConstraintAction: TableManagementAction;
  errorMessage?: string;
  folderName: string;
  initialAddingColumn?: boolean;
  initialSelectedTableId?: string;
  initialTab?: TableManagementTabKey;
  saveColumnGridAction: TableManagementAction;
  saveConstraintAction: TableManagementAction;
  tables: TableManagementData[];
  updateTableAction: TableManagementAction;
}) {
  const initialTableExists = tables.some((table) => table.id === initialSelectedTableId);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(
    initialTableExists ? initialSelectedTableId ?? null : null,
  );
  const [panelInitialTab, setPanelInitialTab] = useState<TableManagementTabKey>(initialTab);
  const selectedTable = tables.find((table) => table.id === selectedTableId) ?? null;

  function openTable(tableId: string) {
    setSelectedTableId(tableId);
    setPanelInitialTab("table");
  }

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="flex max-w-3xl flex-wrap gap-2">
        {tables.map((table) => (
          <button
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border-subtle bg-surface px-3 text-sm font-semibold text-text-primary hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
            key={table.id}
            onClick={() => openTable(table.id)}
            type="button"
          >
            <PanelRightOpen size={16} aria-hidden />
            {table.displayName}
          </button>
        ))}
        {tables.length === 0 ? (
          <div className="rounded-md border border-dashed border-border px-4 py-8">
            <p className="text-sm font-semibold">{folderName} 업무에 테이블이 없습니다.</p>
          </div>
        ) : null}
      </div>

      {selectedTable ? (
        <TableManagementPanel
          key={`${selectedTable.id}:${selectedTable.name}:${selectedTable.displayName}:${selectedTable.columns.map((column) => column.id).join("|")}:${selectedTable.constraints.map((constraint) => constraint.id).join("|")}:${selectedTable.clickhouseOrderByKeys.map((orderKey) => `${orderKey.columnId}:${orderKey.sortOrder}`).join("|")}`}
          createColumnsAction={createColumnsAction}
          deleteConstraintAction={deleteConstraintAction}
          errorMessage={errorMessage}
          initialAddingColumn={initialAddingColumn}
          initialTab={panelInitialTab}
          onActiveTabChange={setPanelInitialTab}
          onClose={() => setSelectedTableId(null)}
          saveColumnGridAction={saveColumnGridAction}
          saveConstraintAction={saveConstraintAction}
          table={selectedTable}
          updateTableAction={updateTableAction}
          projectDbmsType={selectedTable.dbmsType}
        />
      ) : null}
    </main>
  );
}

"use client";

import { TableManagementPanel } from "@/features/table-management/table-management-panel";
import { TableManagementLayerSkeleton } from "@/features/projects/project-loading-states";
import type {
  TableManagementAction,
  TableManagementColumnData,
  TableManagementConstraintData,
  TableManagementData,
  TableManagementTableDetails,
  TableManagementTabKey,
} from "@/features/table-management/table-management-types";
import type { ProjectDbmsType } from "@/lib/dbms/column-types";

type TableManagementLayerProps = {
  canEdit: boolean;
  createColumnsAction: TableManagementAction;
  deleteConstraintAction: TableManagementAction;
  deleteRelationshipAction: TableManagementAction;
  errorMessage?: string;
  initialAddingColumn?: boolean;
  initialColumnId?: string;
  initialTab: TableManagementTabKey;
  isLoading?: boolean;
  onColumnsChanged?: (columns: TableManagementColumnData[], clickhouseOrderByColumnIds?: string[]) => void;
  onConstraintsChanged?: (constraints: TableManagementConstraintData[]) => void;
  onClose: () => void;
  onRelationshipDeleted?: (relationshipId: string) => void | Promise<void>;
  onTableChanged?: (tableDetails: TableManagementTableDetails) => void;
  returnToBasePath: string;
  saveColumnGridAction: TableManagementAction;
  saveConstraintAction: TableManagementAction;
  table: TableManagementData | null;
  updateTableAction: TableManagementAction;
  projectDbmsType: ProjectDbmsType;
};

export function TableManagementLayer({
  canEdit,
  createColumnsAction,
  deleteConstraintAction,
  deleteRelationshipAction,
  errorMessage,
  initialAddingColumn = false,
  initialColumnId,
  initialTab,
  isLoading = false,
  onColumnsChanged,
  onConstraintsChanged,
  onClose,
  onRelationshipDeleted,
  onTableChanged,
  returnToBasePath,
  saveColumnGridAction,
  saveConstraintAction,
  table,
  updateTableAction,
  projectDbmsType,
}: TableManagementLayerProps) {
  if (isLoading || !table) {
    return <TableManagementLayerSkeleton />;
  }

  return (
    <TableManagementPanel
      canEdit={canEdit}
      key={table.id}
      createColumnsAction={createColumnsAction}
      deleteConstraintAction={deleteConstraintAction}
      deleteRelationshipAction={deleteRelationshipAction}
      errorMessage={errorMessage}
      initialAddingColumn={initialAddingColumn}
      initialColumnId={initialColumnId}
      initialTab={initialTab}
      onColumnsChanged={onColumnsChanged}
      onConstraintsChanged={onConstraintsChanged}
      onClose={onClose}
      onRelationshipDeleted={onRelationshipDeleted}
      onTableChanged={onTableChanged}
      returnToBasePath={returnToBasePath}
      saveColumnGridAction={saveColumnGridAction}
      saveConstraintAction={saveConstraintAction}
      table={table}
      updateTableAction={updateTableAction}
      projectDbmsType={projectDbmsType}
    />
  );
}

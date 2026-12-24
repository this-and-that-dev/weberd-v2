import type { TableManagementTabKey } from "@/features/table-management/table-management-types";

export type ProjectEntrySelectionState = {
  columnId?: string;
  folderId?: string;
  isTableDetailsOpen?: boolean;
  relationshipId?: string;
  tab?: TableManagementTabKey;
  tableId?: string;
};

export type ProjectEntryStorage = Pick<Storage, "getItem" | "removeItem" | "setItem">;

export function getProjectListEntryStorageKey(): string;

export function markProjectListEntry(storage: ProjectEntryStorage, projectId: string): void;

export function consumeProjectListEntry(storage: ProjectEntryStorage, projectId: string): boolean;

export function stripProjectTableDetailSelection(selection: ProjectEntrySelectionState): ProjectEntrySelectionState;

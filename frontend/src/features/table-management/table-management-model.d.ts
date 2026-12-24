import type { TableManagementRelationshipData, TableManagementTabKey } from "./table-management-types";

export const tableManagementTabs: Array<{
  key: TableManagementTabKey;
  label: string;
}>;

export function getTableManagementTabs(): typeof tableManagementTabs;

export function getTableRelationshipsForTable<
  T extends Pick<TableManagementRelationshipData, "foreignKeyTableId" | "referencedTableId">,
>(relationships: T[], tableId: string): T[];

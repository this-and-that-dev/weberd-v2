export const tableManagementTabs = [
  { key: "table", label: "테이블" },
  { key: "columns", label: "컬럼" },
  { key: "constraints", label: "제약조건" },
  { key: "relationships", label: "관계" },
];

export function getTableManagementTabs() {
  return tableManagementTabs;
}

export function getTableRelationshipsForTable(relationships, tableId) {
  return relationships.filter(
    (relationship) => relationship.foreignKeyTableId === tableId || relationship.referencedTableId === tableId,
  );
}

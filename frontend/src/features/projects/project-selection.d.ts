export type ProjectSelectionQuery = {
  columnId?: string;
  folderId?: string;
  isTableDetailsOpen?: boolean;
  relationshipId?: string;
  tab?: "table" | "columns" | "constraints" | "relationships";
  tableId?: string;
};

// 이 JS 헬퍼는 호출부의 폴더/다이어그램 모델을 그대로 보존한다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function resolveProjectSelection(folders: unknown[], query: ProjectSelectionQuery): any;

export function closeProjectTableSelection(selection: ProjectSelectionQuery): ProjectSelectionQuery;

export function selectProjectRelationship(
  selection: ProjectSelectionQuery,
  relationshipId: string,
): ProjectSelectionQuery;

export function shouldClearProjectTableSelectionForCanvasSelection(options: {
  nextSelectedTableIds?: string[];
  nextSelectedTextNoteId?: string | null;
  selectedTableId?: string | null;
}): boolean;

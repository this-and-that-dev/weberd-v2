export function resolveProjectSelection(folders, query) {
  const selectedFolder = folders.find((folder) => folder.id === query.folderId) ?? folders[0] ?? null;
  const activeDiagram = selectedFolder?.diagrams[0] ?? null;
  const selectedTable =
    query.tableId && activeDiagram
      ? activeDiagram.tables.find((table) => table.id === query.tableId) ?? null
      : null;
  const selectedRelationship =
    query.relationshipId && activeDiagram
      ? activeDiagram.relationships.find((relationship) => relationship.id === query.relationshipId) ?? null
      : null;

  return {
    selectedFolder,
    activeDiagram,
    selectedTable,
    selectedRelationship,
  };
}

export function closeProjectTableSelection(selection) {
  return selection.folderId
    ? {
        folderId: selection.folderId,
      }
    : {};
}

export function selectProjectRelationship(selection, relationshipId) {
  return selection.folderId
    ? {
        folderId: selection.folderId,
        relationshipId,
      }
    : {
        relationshipId,
      };
}

export function shouldClearProjectTableSelectionForCanvasSelection({
  nextSelectedTableIds = [],
  nextSelectedTextNoteId = null,
  selectedTableId,
}) {
  if (!selectedTableId) {
    return false;
  }

  if (nextSelectedTextNoteId) {
    return true;
  }

  return nextSelectedTableIds.length > 0 && !nextSelectedTableIds.includes(selectedTableId);
}

export function getVisibleExpandedFolderIds(expandedFolderIds) {
  return expandedFolderIds;
}

export function getExpandedFolderIdsAfterToggle(expandedFolderIds, folderId) {
  const next = new Set(expandedFolderIds);

  if (next.has(folderId)) {
    next.delete(folderId);
  } else {
    next.add(folderId);
  }

  return next;
}

export function getExpandedFolderIdsAfterSelection(expandedFolderIds, folderId) {
  return new Set([...expandedFolderIds, folderId]);
}

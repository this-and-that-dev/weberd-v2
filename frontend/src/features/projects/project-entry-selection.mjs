const PROJECT_LIST_ENTRY_KEY = "weberd:project-list-entry";

export function getProjectListEntryStorageKey() {
  return PROJECT_LIST_ENTRY_KEY;
}

export function markProjectListEntry(storage, projectId) {
  try {
    storage.setItem(PROJECT_LIST_ENTRY_KEY, projectId);
  } catch {}
}

export function consumeProjectListEntry(storage, projectId) {
  try {
    if (storage.getItem(PROJECT_LIST_ENTRY_KEY) !== projectId) {
      return false;
    }

    storage.removeItem(PROJECT_LIST_ENTRY_KEY);
    return true;
  } catch {
    return false;
  }
}

export function stripProjectTableDetailSelection(selection) {
  return {
    folderId: selection.folderId,
  };
}

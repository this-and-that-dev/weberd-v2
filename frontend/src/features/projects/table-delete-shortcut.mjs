const editableTagNames = new Set(["input", "textarea", "select", "button", "a"]);

export function isEditableShortcutTarget(target) {
  if (!target || typeof target !== "object") {
    return false;
  }

  if (target.isContentEditable === true) {
    return true;
  }

  const tagName = typeof target.tagName === "string" ? target.tagName.toLowerCase() : "";

  return editableTagNames.has(tagName);
}

export function shouldDeleteSelectedTableFromKeyboard(event) {
  if (!event || (event.key !== "Delete" && event.key !== "Backspace")) {
    return false;
  }

  if (event.isComposing || event.repeat || event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }

  return !isEditableShortcutTarget(event.target);
}

export function shouldDeleteSelectedRelationshipFromKeyboard(event) {
  if (!event || (event.key !== "Delete" && event.key !== "Backspace")) {
    return false;
  }

  if (event.isComposing || event.repeat || event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }

  if (isCanvasRelationshipLinkTarget(event.target)) {
    return true;
  }

  return !isEditableShortcutTarget(event.target);
}

function isCanvasRelationshipLinkTarget(target) {
  if (!target || typeof target !== "object" || typeof target.closest !== "function") {
    return false;
  }

  return Boolean(target.closest("[data-canvas-relationship-link]"));
}

export function getSelectedTableIdForKeyboardDelete({ selectedTableId, focusedTableIds }) {
  return getSelectedTableIdsForKeyboardDelete({ selectedTableId, focusedTableIds }).at(-1) ?? null;
}

export function getSelectedTableIdsForKeyboardDelete({ selectedTableId, focusedTableIds }) {
  const focusedTableIdList = Array.from(focusedTableIds ?? []);

  if (focusedTableIdList.length > 0) {
    return focusedTableIdList;
  }

  if (selectedTableId) {
    return [selectedTableId];
  }

  return [];
}

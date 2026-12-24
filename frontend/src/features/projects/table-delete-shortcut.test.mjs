import test from "node:test";
import assert from "node:assert/strict";
import {
  getSelectedTableIdForKeyboardDelete,
  getSelectedTableIdsForKeyboardDelete,
  isEditableShortcutTarget,
  shouldDeleteSelectedRelationshipFromKeyboard,
  shouldDeleteSelectedTableFromKeyboard,
} from "./table-delete-shortcut.mjs";

test("allows Delete and Backspace to delete a selected table", () => {
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Delete" }), true);
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Backspace" }), true);
});

test("ignores table delete shortcuts while editing text or controls", () => {
  for (const tagName of ["input", "textarea", "select", "button", "a"]) {
    assert.equal(isEditableShortcutTarget({ tagName }), true);
    assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Delete", target: { tagName } }), false);
  }

  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Backspace", target: { isContentEditable: true } }), false);
});

test("ignores shortcut keys during IME composition and modifier shortcuts", () => {
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Delete", isComposing: true }), false);
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Backspace", metaKey: true }), false);
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Backspace", ctrlKey: true }), false);
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Delete", altKey: true }), false);
});

test("ignores unrelated keys", () => {
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Escape" }), false);
  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "d" }), false);
});

test("allows Delete and Backspace when a selected relationship link has focus", () => {
  const relationshipLinkTarget = {
    tagName: "a",
    closest(selector) {
      return selector === "[data-canvas-relationship-link]" ? this : null;
    },
  };

  assert.equal(shouldDeleteSelectedTableFromKeyboard({ key: "Delete", target: relationshipLinkTarget }), false);
  assert.equal(shouldDeleteSelectedRelationshipFromKeyboard({ key: "Delete", target: relationshipLinkTarget }), true);
  assert.equal(shouldDeleteSelectedRelationshipFromKeyboard({ key: "Backspace", target: relationshipLinkTarget }), true);
});

test("keeps relationship delete shortcuts disabled for normal links and inputs", () => {
  assert.equal(shouldDeleteSelectedRelationshipFromKeyboard({ key: "Delete", target: { tagName: "a" } }), false);
  assert.equal(shouldDeleteSelectedRelationshipFromKeyboard({ key: "Backspace", target: { tagName: "input" } }), false);
});

test("uses the focused canvas table when the details panel table is not selected", () => {
  assert.equal(
    getSelectedTableIdForKeyboardDelete({
      focusedTableIds: ["table-a", "table-b"],
      selectedTableId: null,
    }),
    "table-b",
  );
});

test("prefers the focused canvas table over a details panel table", () => {
  assert.equal(
    getSelectedTableIdForKeyboardDelete({
      focusedTableIds: ["table-a", "table-b"],
      selectedTableId: "table-c",
    }),
    "table-b",
  );
});

test("returns all focused canvas tables for keyboard multi delete", () => {
  assert.deepEqual(
    getSelectedTableIdsForKeyboardDelete({
      focusedTableIds: ["table-a", "table-b"],
      selectedTableId: "table-c",
    }),
    ["table-a", "table-b"],
  );
});

test("returns the details panel table for keyboard delete when no canvas tables are focused", () => {
  assert.deepEqual(
    getSelectedTableIdsForKeyboardDelete({
      focusedTableIds: [],
      selectedTableId: "table-c",
    }),
    ["table-c"],
  );
});

test("uses the details panel table when no canvas table is focused", () => {
  assert.equal(
    getSelectedTableIdForKeyboardDelete({
      focusedTableIds: [],
      selectedTableId: "table-c",
    }),
    "table-c",
  );
});

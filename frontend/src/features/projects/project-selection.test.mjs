import assert from "node:assert/strict";
import { test } from "node:test";
import {
  closeProjectTableSelection,
  resolveProjectSelection,
  selectProjectRelationship,
  shouldClearProjectTableSelectionForCanvasSelection,
} from "./project-selection.js";

const folders = [
  {
    id: "folder-a",
    diagrams: [
      {
        id: "diagram-a",
        tables: [
          { id: "table-a1" },
          { id: "table-a2" },
        ],
        relationships: [
          { id: "relationship-a1" },
        ],
      },
    ],
  },
  {
    id: "folder-b",
    diagrams: [
      {
        id: "diagram-b",
        tables: [
          { id: "table-b1" },
        ],
        relationships: [],
      },
    ],
  },
];

test("resolveProjectSelection falls back to the first folder when no folder is selected", () => {
  const selection = resolveProjectSelection(folders, {});

  assert.equal(selection.selectedFolder?.id, "folder-a");
  assert.equal(selection.activeDiagram?.id, "diagram-a");
});

test("resolveProjectSelection ignores stale table and relationship selections from another folder", () => {
  const selection = resolveProjectSelection(folders, {
    folderId: "folder-b",
    tableId: "table-a1",
    relationshipId: "relationship-a1",
  });

  assert.equal(selection.selectedFolder?.id, "folder-b");
  assert.equal(selection.selectedTable, null);
  assert.equal(selection.selectedRelationship, null);
});

test("closeProjectTableSelection keeps the folder and clears table details", () => {
  const selection = closeProjectTableSelection({
    folderId: "folder-a",
    tableId: "table-a1",
    relationshipId: "relationship-a1",
  });

  assert.deepEqual(selection, {
    folderId: "folder-a",
  });
});

test("selectProjectRelationship selects a relationship without opening table details", () => {
  assert.deepEqual(
    selectProjectRelationship({
      folderId: "folder-a",
      tableId: "table-a1",
    }, "relationship-a1"),
    {
      folderId: "folder-a",
      relationshipId: "relationship-a1",
    },
  );
});

test("canvas selection clears an existing table detail selection when another target is selected", () => {
  assert.equal(
    shouldClearProjectTableSelectionForCanvasSelection({
      selectedTableId: "table-a1",
      nextSelectedTableIds: ["table-a2"],
    }),
    true,
  );
  assert.equal(
    shouldClearProjectTableSelectionForCanvasSelection({
      nextSelectedTextNoteId: "note-a1",
      selectedTableId: "table-a1",
    }),
    true,
  );
  assert.equal(
    shouldClearProjectTableSelectionForCanvasSelection({
      selectedTableId: "table-a1",
      nextSelectedTableIds: ["table-a1"],
    }),
    false,
  );
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  consumeProjectListEntry,
  getProjectListEntryStorageKey,
  markProjectListEntry,
  stripProjectTableDetailSelection,
} from "./project-entry-selection.mjs";

test("stripProjectTableDetailSelection keeps the folder but closes restored table details", () => {
  assert.deepEqual(
    stripProjectTableDetailSelection({
      columnId: "column-a",
      folderId: "folder-a",
      isTableDetailsOpen: true,
      relationshipId: "relationship-a",
      tab: "columns",
      tableId: "table-a",
    }),
    {
      folderId: "folder-a",
    },
  );
});

test("project list entry marker is consumed once for the matching project", () => {
  const values = new Map();
  const storage = {
    getItem(key) {
      return values.get(key) ?? null;
    },
    removeItem(key) {
      values.delete(key);
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };

  markProjectListEntry(storage, "project-a");

  assert.equal(values.get(getProjectListEntryStorageKey()), "project-a");
  assert.equal(consumeProjectListEntry(storage, "project-b"), false);
  assert.equal(values.get(getProjectListEntryStorageKey()), "project-a");
  assert.equal(consumeProjectListEntry(storage, "project-a"), true);
  assert.equal(values.has(getProjectListEntryStorageKey()), false);
  assert.equal(consumeProjectListEntry(storage, "project-a"), false);
});

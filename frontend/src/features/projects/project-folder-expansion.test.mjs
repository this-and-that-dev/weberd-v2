import assert from "node:assert/strict";
import test from "node:test";

import {
  getExpandedFolderIdsAfterSelection,
  getExpandedFolderIdsAfterToggle,
  getVisibleExpandedFolderIds,
} from "./project-folder-expansion.mjs";

test("keeps the selected folder collapsed when the user explicitly closes it", () => {
  const visibleFolderIds = getVisibleExpandedFolderIds(new Set(), "folder-a");

  assert.equal(visibleFolderIds.has("folder-a"), false);
});

test("keeps manually expanded folders visible", () => {
  const visibleFolderIds = getVisibleExpandedFolderIds(new Set(["folder-b"]), "folder-a");

  assert.equal(visibleFolderIds.has("folder-b"), true);
});

test("toggles an expanded folder closed", () => {
  const expandedFolderIds = getExpandedFolderIdsAfterToggle(new Set(["folder-a"]), "folder-a");

  assert.equal(expandedFolderIds.has("folder-a"), false);
});

test("expands a selected folder", () => {
  const expandedFolderIds = getExpandedFolderIdsAfterSelection(new Set(["folder-b"]), "folder-a");

  assert.equal(expandedFolderIds.has("folder-a"), true);
  assert.equal(expandedFolderIds.has("folder-b"), true);
});

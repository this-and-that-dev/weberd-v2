import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");

test("workspace loads ClickHouse order by keys through the DDL data API", () => {
  assert.equal(workspaceSource.includes("ddlExportTables"), true);
  assert.equal(workspaceSource.includes("fetchDdlExportTables"), true);
  assert.equal(workspaceSource.includes("ddlDataApiPath"), true);
  assert.equal(workspaceSource.includes("clickhouseOrderByKeys: table.clickhouseOrderByKeys.map((key) => ({"), false);
});

test("workspace updates saved ClickHouse order by keys when column ids are provided", () => {
  assert.equal(workspaceSource.includes("clickhouseOrderByColumnIds?: string[]"), true);
  assert.equal(workspaceSource.includes("clickhouseOrderByColumnIds !== undefined"), true);
  assert.equal(workspaceSource.includes("sortOrder: index + 1"), true);
  assert.equal(workspaceSource.includes("name: column.name"), true);
});

test("workspace keeps ClickHouse order by keys consistent after column edits", () => {
  assert.equal(workspaceSource.includes(": table.clickhouseOrderByKeys"), true);
  assert.equal(workspaceSource.includes(".filter((key) => columns.some((column) => column.id === key.columnId))"), true);
  assert.equal(workspaceSource.includes("const column = columns.find((candidate) => candidate.id === key.columnId);"), true);
  assert.equal(workspaceSource.includes("name: column?.name ?? key.column.name"), true);
});

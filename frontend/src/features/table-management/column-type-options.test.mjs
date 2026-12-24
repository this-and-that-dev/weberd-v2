import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const panelSource = readFileSync(new URL("./table-management-panel.tsx", import.meta.url), "utf8");
const layerSource = readFileSync(new URL("../projects/table-management-layer.tsx", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("../projects/project-workspace-client.tsx", import.meta.url), "utf8");
const columnTypesSource = readFileSync(new URL("../../lib/dbms/column-types.ts", import.meta.url), "utf8");

test("table management panel renders column type options from the project DBMS", () => {
  assert.equal(panelSource.includes("getColumnTypeOptions(projectDbmsType)"), true);
  assert.equal(panelSource.includes('<option value="bigint">bigint</option>'), false);
});

test("project DBMS type is passed into the table management layer", () => {
  assert.equal(layerSource.includes("projectDbmsType"), true);
  assert.equal(workspaceSource.includes("projectDbmsType={projectDbmsType}"), true);
});

test("new column draft rows default to each DBMS string column type", () => {
  assert.equal(columnTypesSource.includes("getDefaultColumnType"), true);
  assert.equal(columnTypesSource.includes('POSTGRESQL: "varchar"'), true);
  assert.equal(columnTypesSource.includes('MYSQL: "VARCHAR"'), true);
  assert.equal(columnTypesSource.includes('MARIADB: "VARCHAR"'), true);
  assert.equal(columnTypesSource.includes('ORACLE: "VARCHAR2"'), true);
  assert.equal(columnTypesSource.includes('CLICKHOUSE: "String"'), true);
  assert.equal(panelSource.includes("getDefaultColumnType(projectDbmsType)"), true);
  assert.equal(panelSource.includes("typeOptions[0]?.value ?? \"\""), false);
});

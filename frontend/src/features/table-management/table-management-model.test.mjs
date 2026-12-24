import assert from "node:assert/strict";
import test from "node:test";

import {
  getTableManagementTabs,
  getTableRelationshipsForTable,
} from "./table-management-model.mjs";

test("table management tabs include relationships after constraints", () => {
  assert.deepEqual(
    getTableManagementTabs().map((tab) => tab.key),
    ["table", "columns", "constraints", "relationships"],
  );
});

test("filters relationships connected to the selected table", () => {
  const relationships = [
    { id: "r1", foreignKeyTableId: "orders", referencedTableId: "users" },
    { id: "r2", foreignKeyTableId: "payments", referencedTableId: "orders" },
    { id: "r3", foreignKeyTableId: "payments", referencedTableId: "users" },
  ];

  assert.deepEqual(
    getTableRelationshipsForTable(relationships, "orders").map((relationship) => relationship.id),
    ["r1", "r2"],
  );
});

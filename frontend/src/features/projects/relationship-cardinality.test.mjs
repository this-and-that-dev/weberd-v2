import assert from "node:assert/strict";
import test from "node:test";

import {
  buildOneToManyRelationshipDraft,
  buildJoinTablePlan,
  getRelationshipCardinalityLabel,
  getRelationshipIconPattern,
  getRelationshipLineMarkers,
} from "./relationship-cardinality.mjs";

test("maps stored relationship types to canvas labels", () => {
  assert.equal(getRelationshipCardinalityLabel("MANY_TO_ONE"), "1:N");
  assert.equal(getRelationshipCardinalityLabel("ONE_TO_ONE"), "1:1");
  assert.equal(getRelationshipCardinalityLabel("MANY_TO_MANY"), "N:M");
  assert.equal(getRelationshipCardinalityLabel(undefined), "1:N");
});

test("maps stored relationship types to crow-foot markers", () => {
  assert.deepEqual(getRelationshipLineMarkers("MANY_TO_ONE"), { start: "many", end: "one" });
  assert.deepEqual(getRelationshipLineMarkers("ONE_TO_ONE"), { start: "one", end: "one" });
  assert.deepEqual(getRelationshipLineMarkers("MANY_TO_MANY"), { start: "many", end: "many" });
});

test("maps stored relationship types to toolbar icon patterns", () => {
  assert.deepEqual(getRelationshipIconPattern("ONE_TO_ONE"), { left: "one", right: "one" });
  assert.deepEqual(getRelationshipIconPattern("MANY_TO_ONE"), { left: "one", right: "many" });
  assert.deepEqual(getRelationshipIconPattern("MANY_TO_MANY"), { left: "many", right: "many" });
});

test("builds a join table plan with deterministic names and placement", () => {
  assert.deepEqual(
    buildJoinTablePlan({
      sourceTableName: "users",
      targetTableName: "roles",
      sourceTablePosition: { x: 80, y: 100 },
      targetTablePosition: { x: 460, y: 100 },
    }),
    {
      tableName: "user_roles",
      sourceColumnName: "user_id",
      targetColumnName: "role_id",
      positionX: 270,
      positionY: 292,
    },
  );
});

test("builds a 1:N draft from parent and child table selections", () => {
  assert.deepEqual(
    buildOneToManyRelationshipDraft({
      parentTable: {
        id: "users",
        name: "users",
        columns: [
          { id: "user-id", name: "id", type: "BIGINT", isPrimaryKey: true },
          { id: "user-email", name: "email", type: "VARCHAR", isPrimaryKey: false },
        ],
      },
      childTable: {
        id: "orders",
        name: "orders",
        columns: [
          { id: "order-id", name: "id", type: "BIGINT", isPrimaryKey: true },
          { id: "order-user-id", name: "user_id", type: "BIGINT", isPrimaryKey: false },
        ],
      },
    }),
    {
      foreignKeyTableId: "orders",
      referencedTableId: "users",
      referencedColumnId: "user-id",
      foreignKeyColumnId: "order-user-id",
      shouldCreateForeignKey: false,
      suggestedForeignKeyName: "user_id",
      suggestedForeignKeyType: "BIGINT",
    },
  );
});

test("prefers an existing child column with the same parent key name", () => {
  assert.deepEqual(
    buildOneToManyRelationshipDraft({
      parentTable: {
        id: "customers",
        name: "customers",
        columns: [
          { id: "customer-code", name: "customer_code", type: "VARCHAR", isPrimaryKey: true },
          { id: "customer-id", name: "id", type: "BIGINT", isPrimaryKey: false },
        ],
      },
      childTable: {
        id: "orders",
        name: "orders",
        columns: [
          { id: "order-id", name: "id", type: "BIGINT", isPrimaryKey: true },
          { id: "order-customer-id", name: "customer_id", type: "BIGINT", isPrimaryKey: false },
          { id: "order-customer-code", name: "customer_code", type: "VARCHAR", isPrimaryKey: false },
        ],
      },
    }),
    {
      foreignKeyTableId: "orders",
      referencedTableId: "customers",
      referencedColumnId: "customer-code",
      foreignKeyColumnId: "order-customer-code",
      shouldCreateForeignKey: false,
      suggestedForeignKeyName: "customer_id",
      suggestedForeignKeyType: "VARCHAR",
    },
  );
});

test("prefers a child key column with the same non-generic parent key name", () => {
  assert.deepEqual(
    buildOneToManyRelationshipDraft({
      parentTable: {
        id: "customers",
        name: "customers",
        columns: [
          { id: "customer-code", name: "customer_code", type: "VARCHAR", isPrimaryKey: true },
        ],
      },
      childTable: {
        id: "customer_profiles",
        name: "customer_profiles",
        columns: [
          { id: "profile-customer-code", name: "customer_code", type: "VARCHAR", isPrimaryKey: true },
          { id: "profile-customer-id", name: "customer_id", type: "BIGINT", isPrimaryKey: false },
        ],
      },
    }),
    {
      foreignKeyTableId: "customer_profiles",
      referencedTableId: "customers",
      referencedColumnId: "customer-code",
      foreignKeyColumnId: "profile-customer-code",
      shouldCreateForeignKey: false,
      suggestedForeignKeyName: "customer_id",
      suggestedForeignKeyType: "VARCHAR",
    },
  );
});

test("does not match generic id primary keys as parent child foreign keys", () => {
  assert.deepEqual(
    buildOneToManyRelationshipDraft({
      parentTable: {
        id: "users",
        name: "users",
        columns: [
          { id: "user-id", name: "id", type: "BIGINT", isPrimaryKey: true },
        ],
      },
      childTable: {
        id: "orders",
        name: "orders",
        columns: [
          { id: "order-id", name: "id", type: "BIGINT", isPrimaryKey: true },
          { id: "order-user-id", name: "user_id", type: "BIGINT", isPrimaryKey: false },
        ],
      },
    }),
    {
      foreignKeyTableId: "orders",
      referencedTableId: "users",
      referencedColumnId: "user-id",
      foreignKeyColumnId: "order-user-id",
      shouldCreateForeignKey: false,
      suggestedForeignKeyName: "user_id",
      suggestedForeignKeyType: "BIGINT",
    },
  );
});

test("suggests a child FK column when no matching 1:N FK exists", () => {
  assert.deepEqual(
    buildOneToManyRelationshipDraft({
      parentTable: {
        id: "categories",
        name: "categories",
        columns: [{ id: "category-id", name: "id", type: "UUID", isPrimaryKey: true }],
      },
      childTable: {
        id: "products",
        name: "products",
        columns: [{ id: "product-id", name: "id", type: "UUID", isPrimaryKey: true }],
      },
    }),
    {
      foreignKeyTableId: "products",
      referencedTableId: "categories",
      referencedColumnId: "category-id",
      foreignKeyColumnId: null,
      shouldCreateForeignKey: true,
      suggestedForeignKeyName: "category_id",
      suggestedForeignKeyType: "UUID",
    },
  );
});

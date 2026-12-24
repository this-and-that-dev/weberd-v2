import assert from "node:assert/strict";
import test from "node:test";

import {
  detectErdExchangeFormat,
  parseDdlExchangeDocuments,
  parseErdExchangeDocuments,
} from "./index.ts";

const ddl = `
CREATE TABLE od_order (
  order_id BIGINT PRIMARY KEY,
  member_id BIGINT NOT NULL,
  order_status VARCHAR(20) NOT NULL DEFAULT 'READY',
  CONSTRAINT uk_od_order_member UNIQUE (member_id)
);

CREATE TABLE od_order_item (
  item_id BIGINT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  qty INTEGER NOT NULL,
  CONSTRAINT fk_item_order FOREIGN KEY (order_id) REFERENCES od_order(order_id)
);

CREATE INDEX idx_order_item_product ON od_order_item(product_id);
`;

test("detects DDL content even when uploaded as a txt file", () => {
  assert.equal(detectErdExchangeFormat(ddl, "commerce_schema.txt"), "ddl");
});

test("parses SQL DDL into the ERD exchange document shape", () => {
  const [document] = parseDdlExchangeDocuments(ddl, {
    dbms: "POSTGRESQL",
    sourceName: "commerce_schema.txt",
  });

  assert.equal(document.version, 1);
  assert.equal(document.source, "ddl");
  assert.equal(document.dbms, "POSTGRESQL");
  assert.equal(document.folder.name, "commerce_schema");
  assert.equal(document.diagram.name, "commerce_schema ERD");
  assert.deepEqual(document.tables.map((table) => table.name), ["od_order", "od_order_item"]);

  const order = document.tables[0];
  assert.deepEqual(
    order.columns.map((column) => [column.name, column.type, column.length, column.nullable, column.isPrimaryKey, column.isUnique]),
    [
      ["order_id", "BIGINT", null, false, true, false],
      ["member_id", "BIGINT", null, false, false, true],
      ["order_status", "VARCHAR", 20, false, false, false],
    ],
  );
  assert.deepEqual(
    order.constraints.map((constraint) => [constraint.type, constraint.name, constraint.columnKeys]),
    [
      ["PRIMARY_KEY", "pk_od_order", ["order_id"]],
      ["UNIQUE", "uk_od_order_member", ["member_id"]],
    ],
  );

  const orderItem = document.tables[1];
  assert.equal(orderItem.columns.find((column) => column.name === "product_id")?.isIndexed, true);
  assert.deepEqual(
    orderItem.constraints.map((constraint) => [constraint.type, constraint.name, constraint.columnKeys]),
    [
      ["PRIMARY_KEY", "pk_od_order_item", ["item_id"]],
      ["INDEX", "idx_order_item_product", ["product_id"]],
    ],
  );

  assert.deepEqual(document.relationships, [
    {
      key: "fk_item_order",
      foreignKeyTableKey: "od_order_item",
      foreignKeyColumnKey: "order_id",
      referencedTableKey: "od_order",
      referencedColumnKey: "order_id",
    },
  ]);
});

test("routes the ddl format through the common parser entrypoint", () => {
  const [document] = parseErdExchangeDocuments(ddl, "ddl", {
    dbms: "POSTGRESQL",
    sourceName: "DDL 가져오기",
  });

  assert.equal(document.source, "ddl");
  assert.equal(document.tables.length, 2);
});

test("applies DDL table and column comments to import display fields", () => {
  const [document] = parseDdlExchangeDocuments(`
CREATE TABLE od_order (
  order_id BIGINT PRIMARY KEY,
  order_status VARCHAR(20) NOT NULL
);

COMMENT ON TABLE od_order IS '주문';
COMMENT ON COLUMN od_order.order_status IS '주문 상태';
`, {
    dbms: "POSTGRESQL",
    sourceName: "comments.sql",
  });

  const table = document.tables[0];
  assert.equal(table.displayName, "주문");
  assert.equal(table.description, "주문");
  assert.equal(table.columns.find((column) => column.name === "order_status")?.displayName, "주문 상태");
  assert.equal(table.columns.find((column) => column.name === "order_status")?.description, "주문 상태");
});

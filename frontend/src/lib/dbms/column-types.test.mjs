import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildColumnTypeValue,
  getColumnTypeTemplateInnerOptions,
  getColumnTypeOptions,
  isColumnTypeAllowed,
  parseColumnTypeTemplateValue,
} from "./column-types.ts";

test("returns DBMS-specific column type options", () => {
  const postgresqlTypes = getColumnTypeOptions("POSTGRESQL").map((option) => option.value);
  const clickhouseTypes = getColumnTypeOptions("CLICKHOUSE").map((option) => option.value);

  assert.deepEqual(postgresqlTypes.slice(0, 4), ["bigint", "integer", "smallint", "numeric"]);
  assert.equal(postgresqlTypes.includes("varchar"), true);
  assert.equal(postgresqlTypes.includes("String"), false);

  assert.deepEqual(clickhouseTypes.slice(0, 4), ["Int8", "Int16", "Int32", "Int64"]);
  assert.equal(clickhouseTypes.includes("String"), true);
  assert.equal(clickhouseTypes.includes("varchar"), false);
});

test("validates column types against the selected DBMS", () => {
  assert.equal(isColumnTypeAllowed("POSTGRESQL", "varchar"), true);
  assert.equal(isColumnTypeAllowed("POSTGRESQL", "VARCHAR"), true);
  assert.equal(isColumnTypeAllowed("POSTGRESQL", "String"), false);

  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "String"), true);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "string"), true);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "varchar"), false);
});

test("includes the expanded ClickHouse column type catalog", () => {
  const clickhouseTypes = getColumnTypeOptions("CLICKHOUSE").map((option) => option.value);
  const expectedTypes = [
    "Int8",
    "Int16",
    "Int32",
    "Int64",
    "Int128",
    "Int256",
    "UInt8",
    "UInt16",
    "UInt32",
    "UInt64",
    "UInt128",
    "UInt256",
    "Float32",
    "Float64",
    "BFloat16",
    "Decimal",
    "Decimal(P)",
    "Decimal(P, S)",
    "Decimal32(S)",
    "Decimal64(S)",
    "Decimal128(S)",
    "Decimal256(S)",
    "Bool",
    "Boolean",
    "String",
    "FixedString",
    "FixedString(N)",
    "Date",
    "Date32",
    "Time",
    "Time64",
    "DateTime",
    "DateTime64",
    "UUID",
    "IPv4",
    "IPv6",
    "Enum",
    "Enum8",
    "Enum16",
    "Array(T)",
    "Nullable(T)",
    "LowCardinality(T)",
    "Dynamic",
    "JSON",
    "AggregateFunction",
    "SimpleAggregateFunction",
    "Point",
    "Ring",
    "LineString",
    "MultiLineString",
    "Polygon",
    "MultiPolygon",
    "Geometry",
    "QBit(element_type, dimension)",
    "Expression",
    "Set",
    "Nothing",
    "Interval",
  ];

  assert.deepEqual(clickhouseTypes, expectedTypes);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "QBit(element_type, dimension)"), true);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "FixedString"), true);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "FixedString(N)"), true);
  assert.equal(clickhouseTypes.includes("Tuple(T1, T2, ...)"), false);
  assert.equal(clickhouseTypes.includes("Map(K, V)"), false);
  assert.equal(clickhouseTypes.includes("Nested(Name1 Type1, Name2 Type2, ...)"), false);
  assert.equal(clickhouseTypes.includes("Variant(T1, T2, ...)"), false);
});

test("builds and validates ClickHouse single-inner template column types", () => {
  assert.equal(buildColumnTypeValue("LowCardinality(T)", "String"), "LowCardinality(String)");
  assert.equal(buildColumnTypeValue("Nullable(T)", "Int64"), "Nullable(Int64)");
  assert.equal(buildColumnTypeValue("Array(T)", "UUID"), "Array(UUID)");

  assert.deepEqual(parseColumnTypeTemplateValue("LowCardinality(String)"), {
    innerType: "String",
    templateType: "LowCardinality(T)",
  });
  assert.equal(getColumnTypeTemplateInnerOptions("LowCardinality(T)").some((option) => option.value === "String"), true);
  assert.equal(getColumnTypeTemplateInnerOptions("LowCardinality(T)").some((option) => option.value === "LowCardinality(T)"), false);

  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "LowCardinality(String)"), true);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "lowcardinality(string)"), true);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "LowCardinality(varchar)"), false);
  assert.equal(isColumnTypeAllowed("CLICKHOUSE", "Array(UUID)"), true);
});

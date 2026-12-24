import assert from "node:assert/strict";
import { test } from "node:test";

import { generateDdl } from "./ddl-generator.ts";

const tableWithColumnComment = {
  id: "t1",
  name: "users",
  displayName: "사용자",
  columns: [
    {
      name: "id",
      displayName: "식별자",
      type: "BIGINT",
      notNull: true,
      isPrimaryKey: true,
    },
    {
      name: "email",
      description: "로그인 이메일",
      type: "VARCHAR",
      length: "255",
      notNull: true,
      isPrimaryKey: false,
    },
  ],
};

const commentOptions = {
  createTableSection: false,
  dropTable: false,
  dropRefFk: false,
  dropFk: false,
  createTable: true,
  tableStorage: false,
  pkIndex: false,
  primaryKey: true,
  indexUsing: false,
  pkStorage: false,
  fk: false,
  uk: false,
  check: false,
  comment: true,
  createViewSection: false,
  viewDrop: false,
  viewCreate: false,
  createIndexSection: false,
  indexDrop: false,
  indexCreate: false,
  indexStorage: false,
  constraintSection: false,
  constraintPk: false,
  constraintPkDrop: false,
  constraintPkAdd: false,
  constraintUk: false,
  constraintUkDrop: false,
  constraintUkAdd: false,
  constraintFk: false,
  constraintFkDrop: false,
  constraintFkAdd: false,
  constraintCheck: false,
  constraintCheckDrop: false,
  constraintCheckAdd: false,
  dropTableSection: false,
  commentSection: false,
};

test("PostgreSQL DDL includes column comments from display name or description", () => {
  const ddl = generateDdl([tableWithColumnComment], "POSTGRESQL", commentOptions);

  assert.match(ddl, /COMMENT ON TABLE "users" IS '사용자';/);
  assert.match(ddl, /COMMENT ON COLUMN "users"\."id" IS '식별자';/);
  assert.match(ddl, /COMMENT ON COLUMN "users"\."email" IS '로그인 이메일';/);
});

test("MySQL DDL includes inline column comments", () => {
  const ddl = generateDdl([tableWithColumnComment], "MYSQL", commentOptions);

  assert.match(ddl, /`id` BIGINT NOT NULL COMMENT '식별자'/);
  assert.match(ddl, /`email` VARCHAR\(255\) NOT NULL COMMENT '로그인 이메일'/);
});

test("ClickHouse DDL includes table and column comments in create table statement", () => {
  const ddl = generateDdl([tableWithColumnComment], "CLICKHOUSE", commentOptions);

  assert.match(ddl, /id Int64 COMMENT '식별자'/);
  assert.match(ddl, /email String COMMENT '로그인 이메일'/);
  assert.match(ddl, /PRIMARY KEY \(id\)\nCOMMENT '사용자';/);
  assert.doesNotMatch(ddl, /COMMENT ON TABLE/);
  assert.doesNotMatch(ddl, /COMMENT ON COLUMN/);
});

test("ClickHouse DDL does not emit a separate comment section", () => {
  const ddl = generateDdl([tableWithColumnComment], "CLICKHOUSE", {
    ...commentOptions,
    commentSection: true,
  });

  assert.doesNotMatch(ddl, /-- \[COMMENT\] Section/);
  assert.doesNotMatch(ddl, /COMMENT ON TABLE/);
  assert.doesNotMatch(ddl, /COMMENT ON COLUMN/);
});

test("ClickHouse DDL preserves native ClickHouse column types", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        columns: [
          { name: "id", type: "Int64", notNull: true, isPrimaryKey: true },
          { name: "title", type: "String", notNull: true, isPrimaryKey: false },
          { name: "created_at", type: "DateTime64", notNull: true, isPrimaryKey: false },
          { name: "memo", type: "String", notNull: false, isPrimaryKey: false },
        ],
      },
    ],
    "CLICKHOUSE",
    commentOptions,
  );

  assert.match(ddl, /id Int64/);
  assert.match(ddl, /title String/);
  assert.match(ddl, /created_at DateTime64/);
  assert.match(ddl, /memo Nullable\(String\)/);
});

test("ClickHouse DDL wraps NULL-allowed LowCardinality inner type", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        columns: [
          { name: "event_type", type: "LowCardinality(String)", notNull: false, isPrimaryKey: false },
        ],
      },
    ],
    "CLICKHOUSE",
    commentOptions,
  );

  assert.match(ddl, /event_type LowCardinality\(Nullable\(String\)\)/);
  assert.doesNotMatch(ddl, /event_type Nullable\(LowCardinality\(String\)\)/);
});

test("ClickHouse DDL uses saved MergeTree order by keys in saved order", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        columns: [
          { name: "id", type: "Int64", notNull: true, isPrimaryKey: false },
          { name: "tenant_id", type: "Int64", notNull: true, isPrimaryKey: false },
          { name: "created_at", type: "DateTime", notNull: true, isPrimaryKey: false },
        ],
        clickhouseOrderByKeys: [
          { columnId: "created-at", name: "created_at", sortOrder: 2 },
          { columnId: "tenant-id", name: "tenant_id", sortOrder: 1 },
        ],
      },
    ],
    "CLICKHOUSE",
    commentOptions,
  );

  assert.match(ddl, /ORDER BY \(tenant_id, created_at\);/);
  assert.doesNotMatch(ddl, /ORDER BY \(id\);/);
});

test("ClickHouse DDL includes selected primary key columns", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        columns: [
          { name: "id", type: "Int64", notNull: true, isPrimaryKey: true },
          { name: "tenant_id", type: "Int64", notNull: true, isPrimaryKey: true },
          { name: "created_at", type: "DateTime", notNull: true, isPrimaryKey: false },
        ],
        clickhouseOrderByKeys: [],
      },
    ],
    "CLICKHOUSE",
    commentOptions,
  );

  assert.match(ddl, /ORDER BY \(id, tenant_id\)/);
  assert.match(ddl, /PRIMARY KEY \(id, tenant_id\);/);
});

test("ClickHouse DDL keeps primary key as the order by prefix", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        columns: [
          { name: "id", type: "Int64", notNull: true, isPrimaryKey: true },
          { name: "tenant_id", type: "Int64", notNull: true, isPrimaryKey: false },
          { name: "created_at", type: "DateTime", notNull: true, isPrimaryKey: false },
        ],
        clickhouseOrderByKeys: [
          { columnId: "tenant-id", name: "tenant_id", sortOrder: 1 },
          { columnId: "created-at", name: "created_at", sortOrder: 2 },
        ],
      },
    ],
    "CLICKHOUSE",
    commentOptions,
  );

  assert.match(ddl, /ORDER BY \(id, tenant_id, created_at\)/);
  assert.match(ddl, /PRIMARY KEY \(id\);/);
});

test("ClickHouse DDL falls back to tuple when saved order by keys are empty", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        columns: [
          { name: "id", type: "Int64", notNull: true, isPrimaryKey: true },
          { name: "created_at", type: "DateTime", notNull: true, isPrimaryKey: false },
        ],
        clickhouseOrderByKeys: [],
      },
    ],
    "CLICKHOUSE",
    { ...commentOptions, primaryKey: false },
  );

  assert.match(ddl, /ORDER BY tuple\(\);/);
});

test("ClickHouse DDL falls back to tuple when saved order by keys are missing", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        columns: [
          { name: "id", type: "Int64", notNull: true, isPrimaryKey: true },
          { name: "created_at", type: "DateTime", notNull: true, isPrimaryKey: false },
        ],
      },
    ],
    "CLICKHOUSE",
    { ...commentOptions, primaryKey: false },
  );

  assert.match(ddl, /ORDER BY tuple\(\);/);
  assert.doesNotMatch(ddl, /ORDER BY \(id\);/);
});

test("ClickHouse DDL emits column DBMS attributes after default values and before comments", () => {
  const ddl = generateDdl(
    [
      {
        id: "clickhouse-events",
        name: "events",
        displayName: "이벤트",
        columns: [
          {
            name: "event_time",
            displayName: "이벤트 시각",
            type: "DateTime",
            notNull: true,
            isPrimaryKey: false,
          },
          {
            name: "event_date",
            displayName: "이벤트 일자",
            type: "Date",
            notNull: true,
            isPrimaryKey: false,
            clickhouseAttributes: [
              { kind: "CODEC", expression: "ZSTD(1)", sortOrder: 2 },
              { kind: "MATERIALIZED", expression: "toDate(event_time)", sortOrder: 1 },
              { kind: "TTL", expression: "event_time + INTERVAL 30 DAY", sortOrder: 3 },
            ],
          },
          {
            name: "event_status",
            type: "String",
            notNull: true,
            isPrimaryKey: false,
            defaultValue: "'READY'",
            clickhouseAttributes: [{ kind: "CODEC", expression: "LZ4", sortOrder: 1 }],
          },
        ],
      },
    ],
    "CLICKHOUSE",
    commentOptions,
  );

  assert.match(
    ddl,
    /event_date Date MATERIALIZED toDate\(event_time\) CODEC\(ZSTD\(1\)\) TTL event_time \+ INTERVAL 30 DAY COMMENT '이벤트 일자'/,
  );
  assert.match(ddl, /event_status String DEFAULT 'READY' CODEC\(LZ4\)/);
  assert.doesNotMatch(ddl, /DEFAULT MATERIALIZED/);
});

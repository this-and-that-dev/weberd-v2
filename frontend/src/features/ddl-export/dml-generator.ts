import type { DdlDbmsType, DdlExportColumn, DdlExportTable, DmlScriptOptions } from "./ddl-export-types";

export function generateDml(
  tables: DdlExportTable[],
  dbms: DdlDbmsType,
  options: DmlScriptOptions,
): string {
  if (tables.length === 0) return "";
  return tables
    .map((t) => generateTableDml(t, dbms, options))
    .filter(Boolean)
    .join("\n\n");
}

function generateTableDml(
  table: DdlExportTable,
  dbms: DdlDbmsType,
  options: DmlScriptOptions,
): string {
  const pkCols = table.columns.filter((c) => c.isPrimaryKey);
  const nonPkCols = table.columns.filter((c) => !c.isPrimaryKey);
  const blocks: string[] = [];

  if (options.insert) blocks.push(genInsert(table, dbms));
  if (options.bulkInsert) blocks.push(genBulkInsert(table, dbms));
  if (options.insertOrReplace) blocks.push(genInsertOrReplace(table, dbms, pkCols));
  if (options.insertOrIgnore) blocks.push(genInsertOrIgnore(table, dbms, pkCols));
  if (options.updateByPk) blocks.push(genUpdateByPk(table, dbms, pkCols, nonPkCols));
  if (options.updateAll) blocks.push(genUpdateAll(table, dbms, nonPkCols));
  if (options.deleteByPk) blocks.push(genDeleteByPk(table, dbms, pkCols));
  if (options.deleteAll) blocks.push(genDeleteAll(table, dbms));
  if (options.truncate) blocks.push(genTruncate(table, dbms));
  if (options.selectAll) blocks.push(genSelectAll(table, dbms));
  if (options.selectByPk) blocks.push(genSelectByPk(table, dbms, pkCols));
  if (options.selectColumns) blocks.push(genSelectColumns(table, dbms));

  if (blocks.length === 0) return "";

  const label = table.displayName ? `${table.name} (${table.displayName})` : table.name;
  return [`-- [${label}]`, ...blocks].join("\n\n");
}

// ── 공통 헬퍼 ─────────────────────────────────────────────────────────────────

function q(name: string, dbms: DdlDbmsType): string {
  if (dbms === "MYSQL" || dbms === "MARIADB") return `\`${name}\``;
  if (dbms === "CLICKHOUSE") return name;
  return `"${name}"`;
}

function param(colName: string, index: number, dbms: DdlDbmsType): string {
  return dbms === "POSTGRESQL" ? `$${index}` : `:${colName}`;
}

function noPkComment(op: string, tableName: string): string {
  return `-- ${op}: PK 컬럼이 정의되지 않았습니다. (${tableName})`;
}

// ── INSERT ────────────────────────────────────────────────────────────────────

function genInsert(table: DdlExportTable, dbms: DdlDbmsType): string {
  const name = q(table.name, dbms);
  const colNames = table.columns.map((c) => q(c.name, dbms)).join(", ");
  const params = table.columns.map((c, i) => param(c.name, i + 1, dbms)).join(", ");
  return `INSERT INTO ${name} (${colNames})\nVALUES (${params});`;
}

function genBulkInsert(table: DdlExportTable, dbms: DdlDbmsType): string {
  const name = q(table.name, dbms);
  const colNames = table.columns.map((c) => q(c.name, dbms)).join(", ");
  const count = table.columns.length;

  const rows = [1, 2, 3].map((row) => {
    const values = table.columns.map((c, ci) => {
      return dbms === "POSTGRESQL"
        ? `$${(row - 1) * count + ci + 1}`
        : `:${c.name}_${row}`;
    });
    return `  (${values.join(", ")})`;
  });

  return `INSERT INTO ${name} (${colNames})\nVALUES\n${rows.join(",\n")};`;
}

function genInsertOrReplace(
  table: DdlExportTable,
  dbms: DdlDbmsType,
  pkCols: DdlExportColumn[],
): string {
  const name = q(table.name, dbms);
  const colNames = table.columns.map((c) => q(c.name, dbms)).join(", ");
  const params = table.columns.map((c, i) => param(c.name, i + 1, dbms)).join(", ");
  const nonPkCols = table.columns.filter((c) => !c.isPrimaryKey);

  if (dbms === "MYSQL" || dbms === "MARIADB") {
    return `REPLACE INTO ${name} (${colNames})\nVALUES (${params});`;
  }

  if (dbms === "POSTGRESQL") {
    if (pkCols.length === 0) return noPkComment("Insert or Replace", table.name);
    const conflict = pkCols.map((c) => q(c.name, dbms)).join(", ");
    const updateSet = nonPkCols
      .map((c) => `  ${q(c.name, dbms)} = EXCLUDED.${q(c.name, dbms)}`)
      .join(",\n");
    return [
      `INSERT INTO ${name} (${colNames})`,
      `VALUES (${params})`,
      `ON CONFLICT (${conflict}) DO UPDATE SET`,
      `${updateSet};`,
    ].join("\n");
  }

  if (dbms === "ORACLE") {
    if (pkCols.length === 0) return noPkComment("Insert or Replace", table.name);
    const onClause = pkCols
      .map((c, i) => `t.${q(c.name, dbms)} = ${param(c.name, i + 1, dbms)}`)
      .join(" AND ");
    const updateSet = nonPkCols
      .map((c, i) => `  t.${q(c.name, dbms)} = ${param(c.name, pkCols.length + i + 1, dbms)}`)
      .join(",\n");
    const insertCols = table.columns.map((c) => q(c.name, dbms)).join(", ");
    const insertParams = table.columns.map((c, i) => param(c.name, i + 1, dbms)).join(", ");
    return [
      `MERGE INTO ${name} t USING DUAL ON (${onClause})`,
      `WHEN MATCHED THEN UPDATE SET`,
      updateSet,
      `WHEN NOT MATCHED THEN INSERT (${insertCols})`,
      `  VALUES (${insertParams});`,
    ].join("\n");
  }

  // ClickHouse
  return [
    `-- ClickHouse는 INSERT OR REPLACE를 직접 지원하지 않습니다.`,
    `-- ReplacingMergeTree 엔진을 사용하거나 OPTIMIZE TABLE 후 조회하세요.`,
  ].join("\n");
}

function genInsertOrIgnore(
  table: DdlExportTable,
  dbms: DdlDbmsType,
  pkCols: DdlExportColumn[],
): string {
  const name = q(table.name, dbms);
  const colNames = table.columns.map((c) => q(c.name, dbms)).join(", ");
  const params = table.columns.map((c, i) => param(c.name, i + 1, dbms)).join(", ");

  if (dbms === "MYSQL" || dbms === "MARIADB") {
    return `INSERT IGNORE INTO ${name} (${colNames})\nVALUES (${params});`;
  }

  if (dbms === "POSTGRESQL") {
    if (pkCols.length === 0) return noPkComment("Insert or Ignore", table.name);
    const conflict = pkCols.map((c) => q(c.name, dbms)).join(", ");
    return [
      `INSERT INTO ${name} (${colNames})`,
      `VALUES (${params})`,
      `ON CONFLICT (${conflict}) DO NOTHING;`,
    ].join("\n");
  }

  if (dbms === "ORACLE") {
    if (pkCols.length === 0) return noPkComment("Insert or Ignore", table.name);
    const whereClause = pkCols
      .map((c, i) => `${q(c.name, dbms)} = ${param(c.name, i + 1, dbms)}`)
      .join(" AND ");
    return [
      `INSERT INTO ${name} (${colNames})`,
      `SELECT ${params} FROM DUAL`,
      `WHERE NOT EXISTS (`,
      `  SELECT 1 FROM ${name} WHERE ${whereClause}`,
      `);`,
    ].join("\n");
  }

  return `-- ClickHouse는 INSERT OR IGNORE를 지원하지 않습니다.`;
}

// ── UPDATE ────────────────────────────────────────────────────────────────────

function genUpdateByPk(
  table: DdlExportTable,
  dbms: DdlDbmsType,
  pkCols: DdlExportColumn[],
  nonPkCols: DdlExportColumn[],
): string {
  if (pkCols.length === 0) return noPkComment("Update by PK", table.name);
  if (nonPkCols.length === 0) return `-- Update by PK: 업데이트할 비-PK 컬럼이 없습니다. (${table.name})`;

  const name = q(table.name, dbms);
  let idx = 1;
  const setClauses = nonPkCols.map((c) => `  ${q(c.name, dbms)} = ${param(c.name, idx++, dbms)}`);
  const whereClauses = pkCols.map((c) => `${q(c.name, dbms)} = ${param(c.name, idx++, dbms)}`);

  return [
    `UPDATE ${name}`,
    `SET`,
    setClauses.join(",\n"),
    `WHERE ${whereClauses.join(" AND ")};`,
  ].join("\n");
}

function genUpdateAll(
  table: DdlExportTable,
  dbms: DdlDbmsType,
  nonPkCols: DdlExportColumn[],
): string {
  const name = q(table.name, dbms);
  const cols = nonPkCols.length > 0 ? nonPkCols : table.columns;
  const setClauses = cols.map((c, i) => `  ${q(c.name, dbms)} = ${param(c.name, i + 1, dbms)}`);

  return [
    `-- WARNING: WHERE 조건 없이 전체 행을 업데이트합니다!`,
    `UPDATE ${name}`,
    `SET`,
    setClauses.join(",\n") + ";",
  ].join("\n");
}

// ── DELETE ────────────────────────────────────────────────────────────────────

function genDeleteByPk(
  table: DdlExportTable,
  dbms: DdlDbmsType,
  pkCols: DdlExportColumn[],
): string {
  if (pkCols.length === 0) return noPkComment("Delete by PK", table.name);

  const name = q(table.name, dbms);
  const whereClauses = pkCols.map((c, i) => `${q(c.name, dbms)} = ${param(c.name, i + 1, dbms)}`);
  return `DELETE FROM ${name}\nWHERE ${whereClauses.join(" AND ")};`;
}

function genDeleteAll(table: DdlExportTable, dbms: DdlDbmsType): string {
  const name = q(table.name, dbms);
  return `-- WARNING: WHERE 조건 없이 전체 행을 삭제합니다!\nDELETE FROM ${name};`;
}

function genTruncate(table: DdlExportTable, dbms: DdlDbmsType): string {
  const name = q(table.name, dbms);
  return `TRUNCATE TABLE ${name};`;
}

// ── SELECT ────────────────────────────────────────────────────────────────────

function genSelectAll(table: DdlExportTable, dbms: DdlDbmsType): string {
  const name = q(table.name, dbms);
  return `SELECT *\nFROM ${name};`;
}

function genSelectByPk(
  table: DdlExportTable,
  dbms: DdlDbmsType,
  pkCols: DdlExportColumn[],
): string {
  if (pkCols.length === 0) return noPkComment("Select by PK", table.name);

  const name = q(table.name, dbms);
  const colList = table.columns.map((c) => `  ${q(c.name, dbms)}`).join(",\n");
  const whereClauses = pkCols.map((c, i) => `${q(c.name, dbms)} = ${param(c.name, i + 1, dbms)}`);

  return [`SELECT`, colList, `FROM ${name}`, `WHERE ${whereClauses.join(" AND ")};`].join("\n");
}

function genSelectColumns(table: DdlExportTable, dbms: DdlDbmsType): string {
  const name = q(table.name, dbms);
  const colList = table.columns.map((c) => `  ${q(c.name, dbms)}`).join(",\n");
  return [`SELECT`, colList, `FROM ${name};`].join("\n");
}

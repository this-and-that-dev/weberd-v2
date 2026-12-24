import type { DdlDbmsType, DdlExportColumn, DdlExportTable, DdlScriptOptions } from "./ddl-export-types";

export function generateDdl(
  tables: DdlExportTable[],
  dbms: DdlDbmsType,
  options: DdlScriptOptions,
): string {
  if (tables.length === 0) return "";

  const blocks: string[] = [];

  // [DROP TABLE] Section — 선택된 테이블 DROP 문 모음
  if (options.dropTableSection) {
    const drops = tables.map((t) => dropTableStatement(t, dbms)).join("\n");
    blocks.push(`-- [DROP TABLE] Section\n${drops}`);
  }

  // [CREATE TABLE] Section
  if (options.createTable || options.dropTable) {
    const creates = tables.map((t) => generateTableDdl(t, dbms, options)).join("\n\n");
    blocks.push(creates);
  }

  // [COMMENT] Section — 별도 섹션으로 COMMENT 문 모음
  if (options.commentSection) {
    const comments = tables
      .flatMap((t) => commentStatements(t, dbms))
      .filter(Boolean)
      .join("\n");
    if (comments) blocks.push(`-- [COMMENT] Section\n${comments}`);
  }

  return blocks.join("\n\n");
}

// ── DROP TABLE 단일 문 ────────────────────────────────────────────────────────

function dropTableStatement(table: DdlExportTable, dbms: DdlDbmsType): string {
  const name = q(table.name, dbms);
  if (dbms === "ORACLE") return `DROP TABLE ${name};`;
  return `DROP TABLE IF EXISTS ${name};`;
}

// ── COMMENT 단일 문 ───────────────────────────────────────────────────────────

function commentStatements(table: DdlExportTable, dbms: DdlDbmsType): string[] {
  if (dbms === "MYSQL" || dbms === "MARIADB" || dbms === "CLICKHOUSE") return [];

  const name = q(table.name, dbms);
  const comments: string[] = [];

  if (table.displayName) {
    comments.push(`COMMENT ON TABLE ${name} IS '${sqlString(table.displayName)}';`);
  }

  table.columns.forEach((column) => {
    const comment = columnComment(column);
    if (comment) {
      comments.push(`COMMENT ON COLUMN ${name}.${q(column.name, dbms)} IS '${sqlString(comment)}';`);
    }
  });

  return comments;
}

function columnComment(column: DdlExportColumn): string {
  return column.displayName?.trim() || column.description?.trim() || "";
}

function sqlString(value: string): string {
  return value.replaceAll("'", "''");
}

// ── 테이블 DDL ────────────────────────────────────────────────────────────────

function generateTableDdl(table: DdlExportTable, dbms: DdlDbmsType, options: DdlScriptOptions): string {
  switch (dbms) {
    case "MYSQL":
    case "MARIADB":
      return mysqlDdl(table, options);
    case "POSTGRESQL":
      return postgresDdl(table, options);
    case "ORACLE":
      return oracleDdl(table, options);
    case "CLICKHOUSE":
      return clickhouseDdl(table, options);
  }
}

// ── quoting ──────────────────────────────────────────────────────────────────

function q(name: string, dbms: DdlDbmsType): string {
  if (dbms === "MYSQL" || dbms === "MARIADB") return `\`${name}\``;
  if (dbms === "CLICKHOUSE") return name;
  return `"${name}"`;
}

// ── type mapping ──────────────────────────────────────────────────────────────

function mysqlType(col: DdlExportColumn): string {
  const t = col.type.toUpperCase();
  const len = col.length ? `(${col.length})` : "";
  const decLen = col.length && col.scale ? `(${col.length},${col.scale})` : col.length ? `(${col.length})` : "";

  if (t === "BOOLEAN" || t === "BOOL") return "TINYINT(1)";
  if (t === "TEXT" || t === "LONGTEXT" || t === "MEDIUMTEXT" || t === "TINYTEXT") return t;
  if (t === "DECIMAL" || t === "NUMERIC") return `${t}${decLen || "(10,2)"}`;
  if (t === "VARCHAR" || t === "CHAR") return `${t}${len || "(255)"}`;
  return `${t}${len}`;
}

function postgresType(col: DdlExportColumn): string {
  const t = col.type.toUpperCase();
  const len = col.length ? `(${col.length})` : "";
  const decLen = col.length && col.scale ? `(${col.length},${col.scale})` : col.length ? `(${col.length})` : "";

  if (t === "TINYINT" || t === "BOOLEAN" || t === "BOOL") return "BOOLEAN";
  if (t === "INT" || t === "INTEGER" || t === "MEDIUMINT") return "INTEGER";
  if (t === "SMALLINT") return "SMALLINT";
  if (t === "DECIMAL" || t === "NUMERIC") return `NUMERIC${decLen || "(10,2)"}`;
  if (t === "DATETIME") return "TIMESTAMP";
  if (t === "VARCHAR" || t === "CHAR") return `${t}${len || "(255)"}`;
  if (t === "TEXT" || t === "LONGTEXT" || t === "MEDIUMTEXT" || t === "TINYTEXT") return "TEXT";
  return `${t}${len}`;
}

function oracleType(col: DdlExportColumn): string {
  const t = col.type.toUpperCase();
  const len = col.length ? `(${col.length})` : "";
  const decLen = col.length && col.scale ? `(${col.length},${col.scale})` : col.length ? `(${col.length})` : "";

  if (t === "VARCHAR" || t === "VARCHAR2") return `VARCHAR2${len || "(255)"}`;
  if (t === "CHAR") return `CHAR${len || "(1)"}`;
  if (t === "INT" || t === "INTEGER" || t === "MEDIUMINT") return "NUMBER(10)";
  if (t === "BIGINT") return "NUMBER(19)";
  if (t === "SMALLINT" || t === "TINYINT") return "NUMBER(5)";
  if (t === "BOOLEAN" || t === "BOOL") return "NUMBER(1)";
  if (t === "DECIMAL" || t === "NUMERIC" || t === "FLOAT" || t === "DOUBLE") return `NUMBER${decLen || ""}`;
  if (t === "TEXT" || t === "LONGTEXT" || t === "MEDIUMTEXT" || t === "TINYTEXT") return "CLOB";
  if (t === "DATETIME" || t === "TIMESTAMP") return "TIMESTAMP";
  return `${t}${len}`;
}

function clickhouseType(col: DdlExportColumn): string {
  const lowCardinalityInnerType = clickhouseSingleArgumentType(col.type, "LowCardinality");
  if (lowCardinalityInnerType) {
    const innerType =
      !col.notNull && !clickhouseSingleArgumentType(lowCardinalityInnerType, "Nullable")
        ? `Nullable(${lowCardinalityInnerType})`
        : lowCardinalityInnerType;
    return `LowCardinality(${innerType})`;
  }

  const t = col.type.toUpperCase();
  const decLen = col.length && col.scale ? `(${col.length},${col.scale})` : col.length ? `(${col.length})` : "(10,2)";
  const nativeType = clickhouseNativeType(col.type);
  if (nativeType) {
    const formattedNativeType =
      nativeType === "Decimal"
        ? `Decimal${decLen}`
        : nativeType === "FixedString" && col.length
          ? `FixedString(${col.length})`
          : nativeType;

    return col.notNull ? formattedNativeType : `Nullable(${formattedNativeType})`;
  }

  if (t === "VARCHAR" || t === "CHAR" || t === "TEXT" || t === "LONGTEXT" || t === "MEDIUMTEXT" || t === "TINYTEXT") return col.notNull ? "String" : "Nullable(String)";
  if (t === "BIGINT") return col.notNull ? "Int64" : "Nullable(Int64)";
  if (t === "INT" || t === "INTEGER" || t === "MEDIUMINT") return col.notNull ? "Int32" : "Nullable(Int32)";
  if (t === "SMALLINT") return col.notNull ? "Int16" : "Nullable(Int16)";
  if (t === "TINYINT") return col.notNull ? "UInt8" : "Nullable(UInt8)";
  if (t === "BOOLEAN" || t === "BOOL") return col.notNull ? "Boolean" : "Nullable(Boolean)";
  if (t === "DECIMAL" || t === "NUMERIC") return col.notNull ? `Decimal${decLen}` : `Nullable(Decimal${decLen})`;
  if (t === "FLOAT") return col.notNull ? "Float32" : "Nullable(Float32)";
  if (t === "DOUBLE") return col.notNull ? "Float64" : "Nullable(Float64)";
  if (t === "DATE") return col.notNull ? "Date" : "Nullable(Date)";
  if (t === "DATETIME" || t === "TIMESTAMP") return col.notNull ? "DateTime" : "Nullable(DateTime)";
  return t;
}

function clickhouseSingleArgumentType(type: string, wrapperName: string): string | null {
  const trimmedType = type.trim();
  const prefix = `${wrapperName}(`;

  if (!trimmedType.toLocaleLowerCase("en-US").startsWith(prefix.toLocaleLowerCase("en-US"))) {
    return null;
  }

  if (!trimmedType.endsWith(")")) {
    return null;
  }

  const innerType = trimmedType.slice(prefix.length, -1).trim();
  return innerType || null;
}

function clickhouseNativeType(type: string) {
  const normalizedType = type.trim().toLocaleLowerCase("en-US");
  const nativeTypes = [
    "Int8",
    "Int16",
    "Int32",
    "Int64",
    "UInt8",
    "UInt16",
    "UInt32",
    "UInt64",
    "Float32",
    "Float64",
    "Decimal",
    "String",
    "FixedString",
    "Date",
    "Date32",
    "DateTime",
    "DateTime64",
    "Boolean",
    "UUID",
    "JSON",
  ];

  return nativeTypes.find((nativeType) => nativeType.toLocaleLowerCase("en-US") === normalizedType) ?? null;
}

function clickhouseColumnAttributes(column: DdlExportColumn): string {
  const attributes = [...(column.clickhouseAttributes ?? [])]
    .map((attribute) => ({
      ...attribute,
      expression: attribute.expression.trim(),
    }))
    .filter((attribute) => attribute.expression)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (attributes.length === 0) {
    return "";
  }

  return attributes
    .map((attribute) => {
      if (attribute.kind === "CODEC") {
        return `CODEC(${attribute.expression})`;
      }

      return `${attribute.kind} ${attribute.expression}`;
    })
    .join(" ");
}

// ── generators ────────────────────────────────────────────────────────────────

function mysqlDdl(table: DdlExportTable, options: DdlScriptOptions): string {
  const dbms: DdlDbmsType = "MYSQL";
  const name = q(table.name, dbms);
  const pkCols = table.columns.filter((c) => c.isPrimaryKey);
  const parts: string[] = [];

  if (options.dropTable) {
    parts.push(`DROP TABLE IF EXISTS ${name};`);
  }

  if (options.createTable) {
    const colLines = table.columns.map((col) => {
      const colName = q(col.name, dbms);
      const type = mysqlType(col);
      const notNull = col.notNull ? "NOT NULL" : "NULL";
      const def = col.defaultValue ? ` DEFAULT ${col.defaultValue}` : "";
      const comment = options.comment && columnComment(col) ? ` COMMENT '${sqlString(columnComment(col))}'` : "";
      return `  ${colName} ${type} ${notNull}${def}${comment}`;
    });

    if (options.primaryKey && pkCols.length > 0) {
      colLines.push(`  PRIMARY KEY (${pkCols.map((c) => q(c.name, dbms)).join(", ")})`);
    }

    const storageClause = options.tableStorage ? " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4" : "";
    const commentClause = options.comment && table.displayName ? ` COMMENT='${table.displayName}'` : "";

    parts.push([
      `CREATE TABLE ${name} (`,
      colLines.join(",\n"),
      `)${storageClause}${commentClause};`,
    ].join("\n"));
  }

  return parts.join("\n");
}

function postgresDdl(table: DdlExportTable, options: DdlScriptOptions): string {
  const dbms: DdlDbmsType = "POSTGRESQL";
  const name = q(table.name, dbms);
  const pkCols = table.columns.filter((c) => c.isPrimaryKey);
  const parts: string[] = [];

  if (options.dropTable) {
    parts.push(`DROP TABLE IF EXISTS ${name};`);
  }

  if (options.createTable) {
    const colLines = table.columns.map((col) => {
      const colName = q(col.name, dbms);
      const type = postgresType(col);
      const notNull = col.notNull ? " NOT NULL" : "";
      const def = col.defaultValue ? ` DEFAULT ${col.defaultValue}` : "";
      return `  ${colName} ${type}${notNull}${def}`;
    });

    if (options.primaryKey && pkCols.length > 0) {
      colLines.push(`  PRIMARY KEY (${pkCols.map((c) => q(c.name, dbms)).join(", ")})`);
    }

    parts.push([`CREATE TABLE ${name} (`, colLines.join(",\n"), ");"].join("\n"));

    if (options.comment) {
      parts.push(...commentStatements(table, dbms));
    }
  }

  return parts.join("\n");
}

function oracleDdl(table: DdlExportTable, options: DdlScriptOptions): string {
  const dbms: DdlDbmsType = "ORACLE";
  const name = q(table.name, dbms);
  const pkCols = table.columns.filter((c) => c.isPrimaryKey);
  const parts: string[] = [];

  if (options.dropTable) {
    parts.push(`DROP TABLE ${name};`);
  }

  if (options.createTable) {
    const colLines = table.columns.map((col) => {
      const colName = q(col.name, dbms);
      const type = oracleType(col);
      const notNull = col.notNull ? " NOT NULL" : "";
      const def = col.defaultValue ? ` DEFAULT ${col.defaultValue}` : "";
      return `  ${colName} ${type}${notNull}${def}`;
    });

    if (options.primaryKey && pkCols.length > 0) {
      const pkName = `PK_${table.name.toUpperCase()}`;
      colLines.push(`  CONSTRAINT "${pkName}" PRIMARY KEY (${pkCols.map((c) => q(c.name, dbms)).join(", ")})`);
    }

    parts.push([`CREATE TABLE ${name} (`, colLines.join(",\n"), ");"].join("\n"));

    if (options.comment) {
      parts.push(...commentStatements(table, dbms));
    }
  }

  return parts.join("\n");
}

function clickhouseDdl(table: DdlExportTable, options: DdlScriptOptions): string {
  const parts: string[] = [];

  if (options.dropTable) {
    parts.push(`DROP TABLE IF EXISTS ${table.name};`);
  }

  if (options.createTable) {
    const colLines = table.columns.map((col) => {
      const type = clickhouseType(col);
      const def = col.defaultValue ? ` DEFAULT ${col.defaultValue}` : "";
      const attributes = clickhouseColumnAttributes(col);
      const attributeClause = attributes ? ` ${attributes}` : "";
      const comment = options.comment && columnComment(col) ? ` COMMENT '${sqlString(columnComment(col))}'` : "";
      return `  ${col.name} ${type}${def}${attributeClause}${comment}`;
    });

    const savedOrderByKeys = [...(table.clickhouseOrderByKeys ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
    const primaryKeyColumns = options.primaryKey ? table.columns.filter((col) => col.isPrimaryKey).map((col) => col.name) : [];
    const savedOrderByColumns = savedOrderByKeys.map((key) => key.name).filter(Boolean);
    const orderByColumns = [...primaryKeyColumns, ...savedOrderByColumns.filter((name) => !primaryKeyColumns.includes(name))];
    const orderBy = orderByColumns.length > 0 ? orderByColumns.join(", ") : "tuple()";
    const orderByClause = orderBy === "tuple()" ? orderBy : `(${orderBy})`;
    const tableClauses = [
      `CREATE TABLE ${table.name} (`,
      colLines.join(",\n"),
      `) ENGINE = MergeTree()`,
      `ORDER BY ${orderByClause}`,
    ];

    if (primaryKeyColumns.length > 0) {
      tableClauses.push(`PRIMARY KEY (${primaryKeyColumns.join(", ")})`);
    }

    if (options.comment && table.displayName) {
      tableClauses.push(`COMMENT '${sqlString(table.displayName)}'`);
    }

    tableClauses[tableClauses.length - 1] = `${tableClauses[tableClauses.length - 1]};`;
    parts.push(tableClauses.join("\n"));
  }

  return parts.join("\n");
}

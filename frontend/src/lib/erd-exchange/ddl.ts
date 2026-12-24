import { DbmsType, TableConstraintType } from "@prisma/client";
import { erdExchangeSchema, type ErdExchangeDocument } from "./schema.ts";

export type DdlParseOptions = {
  dbms?: DbmsType;
  sourceName?: string;
};

type ParsedColumn = ErdExchangeDocument["tables"][number]["columns"][number];
type ParsedConstraint = ErdExchangeDocument["tables"][number]["constraints"][number];
type ParsedRelationship = ErdExchangeDocument["relationships"][number];
type ParsedComment =
  | {
      kind: "table";
      tableKey: string;
      value: string;
    }
  | {
      columnKey: string;
      kind: "column";
      tableKey: string;
      value: string;
    };

export function parseDdlExchangeDocuments(content: string, options: DdlParseOptions = {}): ErdExchangeDocument[] {
  const sourceName = options.sourceName?.trim() || "DDL 가져오기";
  const baseName = normalizeBaseName(sourceName);
  const tables = new Map<string, ErdExchangeDocument["tables"][number]>();
  const relationships: ParsedRelationship[] = [];
  const comments: ParsedComment[] = [];

  for (const statement of splitSqlStatements(content)) {
    const createTable = parseCreateTableStatement(statement);
    if (createTable) {
      tables.set(createTable.key, createTable);
      relationships.push(...createTable.relationships);
      continue;
    }

    const index = parseCreateIndexStatement(statement);
    if (index) {
      const table = tables.get(index.tableKey);
      if (table) {
        table.constraints.push(index.constraint);
        for (const columnKey of index.constraint.columnKeys) {
          const column = table.columns.find((item) => item.key === columnKey);
          if (column) {
            column.isIndexed = true;
          }
        }
      }
    }

    const comment = parseCommentStatement(statement);
    if (comment) {
      comments.push(comment);
    }
  }

  applyParsedComments(tables, comments);

  const tableList = Array.from(tables.values());
  if (tableList.length === 0) {
    throw new Error("DDL에서 CREATE TABLE 문을 찾을 수 없습니다.");
  }

  return [erdExchangeSchema.parse({
    version: 1,
    source: "ddl",
    dbms: options.dbms ?? DbmsType.POSTGRESQL,
    folder: {
      name: baseName,
      description: null,
    },
    diagram: {
      name: `${baseName} ERD`,
      description: null,
    },
    tables: tableList,
    relationships,
  })];
}

function parseCreateTableStatement(statement: string) {
  const match = statement.match(/^\s*create\s+table\s+(?:if\s+not\s+exists\s+)?([^\s(]+)\s*\(([\s\S]*)\)\s*$/i);
  if (!match) {
    return null;
  }

  const tableName = normalizeIdentifier(match[1] ?? "");
  const tableKey = tableName;
  const table: ErdExchangeDocument["tables"][number] = {
    key: tableKey,
    name: tableName,
    displayName: null,
    secondaryName: null,
    description: null,
    columns: [],
    constraints: [],
  };
  const relationships: ParsedRelationship[] = [];

  for (const item of splitTopLevel(match[2] ?? "")) {
    const trimmed = item.trim();
    if (!trimmed) {
      continue;
    }

    const tableConstraint = parseTableConstraint(trimmed, tableKey);
    if (tableConstraint) {
      if (tableConstraint.constraint) {
        table.constraints.push(tableConstraint.constraint);
        applyConstraintFlags(table.columns, tableConstraint.constraint);
      }
      if (tableConstraint.relationship) {
        relationships.push(tableConstraint.relationship);
      }
      continue;
    }

    const column = parseColumnDefinition(trimmed, tableKey);
    if (column) {
      table.columns.push(column.column);
      table.constraints.push(...column.constraints);
      if (column.relationship) {
        relationships.push({
          ...column.relationship,
          foreignKeyTableKey: tableKey,
        });
      }
    }
  }

  applyConstraintFlagsFromAllConstraints(table.columns, table.constraints);
  return {
    ...table,
    relationships,
  };
}

function parseColumnDefinition(definition: string, tableKey: string): {
  column: ParsedColumn;
  constraints: ParsedConstraint[];
  relationship: Omit<ParsedRelationship, "foreignKeyTableKey"> | null;
} | null {
  const nameMatch = definition.match(/^\s*("[^"]+"|`[^`]+`|\[[^\]]+\]|[A-Za-z_][\w$]*)\s+([\s\S]+)$/);
  if (!nameMatch) {
    return null;
  }

  const columnName = normalizeIdentifier(nameMatch[1] ?? "");
  const rest = nameMatch[2] ?? "";
  const rawType = rest.split(/\s+(?:primary\s+key|not\s+null|null|unique|default|references|check)\b/i)[0]?.trim() || "varchar";
  const type = parseColumnType(rawType);
  const isPrimaryKey = /\bprimary\s+key\b/i.test(rest);
  const isUnique = /\bunique\b/i.test(rest);
  const constraints: ParsedConstraint[] = [];

  if (isPrimaryKey) {
    constraints.push({
      key: `pk_${tableKey}`,
      type: TableConstraintType.PRIMARY_KEY,
      name: `pk_${tableKey}`,
      columnKeys: [columnName],
    });
  }

  if (isUnique && !isPrimaryKey) {
    constraints.push({
      key: `uk_${columnName}`,
      type: TableConstraintType.UNIQUE,
      name: `uk_${columnName}`,
      columnKeys: [columnName],
    });
  }

  const referencesMatch = rest.match(/\breferences\s+([^\s(]+)\s*\(([^)]+)\)/i);
  const relationship = referencesMatch
    ? {
        key: `fk_${columnName}_${normalizeIdentifier(referencesMatch[1] ?? "")}`,
        foreignKeyColumnKey: columnName,
        referencedTableKey: normalizeIdentifier(referencesMatch[1] ?? ""),
        referencedColumnKey: normalizeIdentifier(splitTopLevel(referencesMatch[2] ?? "")[0] ?? ""),
      }
    : null;

  return {
    column: {
      key: columnName,
      name: columnName,
      displayName: null,
      type: type.name,
      length: type.length,
      precision: type.precision,
      scale: type.scale,
      nullable: !isPrimaryKey && !/\bnot\s+null\b/i.test(rest),
      defaultValue: parseDefaultValue(rest),
      description: null,
      isPrimaryKey,
      isUnique,
      isIndexed: false,
    },
    constraints,
    relationship,
  };
}

function parseTableConstraint(definition: string, tableKey: string): {
  constraint: ParsedConstraint | null;
  relationship: ParsedRelationship | null;
} | null {
  const namedMatch = definition.match(/^\s*constraint\s+([^\s]+)\s+([\s\S]+)$/i);
  const constraintName = namedMatch ? normalizeIdentifier(namedMatch[1] ?? "") : "";
  const body = namedMatch ? namedMatch[2] ?? "" : definition;

  const pkMatch = body.match(/^\s*primary\s+key\s*\(([^)]+)\)/i);
  if (pkMatch) {
    const columnKeys = splitIdentifierList(pkMatch[1] ?? "");
    return {
      constraint: {
        key: constraintName || `pk_${columnKeys.join("_")}`,
        type: TableConstraintType.PRIMARY_KEY,
        name: constraintName || `pk_${columnKeys.join("_")}`,
        columnKeys,
      },
      relationship: null,
    };
  }

  const uniqueMatch = body.match(/^\s*unique\s*\(([^)]+)\)/i);
  if (uniqueMatch) {
    const columnKeys = splitIdentifierList(uniqueMatch[1] ?? "");
    return {
      constraint: {
        key: constraintName || `uk_${columnKeys.join("_")}`,
        type: TableConstraintType.UNIQUE,
        name: constraintName || `uk_${columnKeys.join("_")}`,
        columnKeys,
      },
      relationship: null,
    };
  }

  const fkMatch = body.match(/^\s*foreign\s+key\s*\(([^)]+)\)\s*references\s+([^\s(]+)\s*\(([^)]+)\)/i);
  if (fkMatch) {
    const foreignKeyColumnKey = splitIdentifierList(fkMatch[1] ?? "")[0] ?? "";
    const referencedColumnKey = splitIdentifierList(fkMatch[3] ?? "")[0] ?? "";
    return {
      constraint: null,
      relationship: {
        key: constraintName || `fk_${foreignKeyColumnKey}_${normalizeIdentifier(fkMatch[2] ?? "")}`,
        foreignKeyTableKey: tableKey,
        foreignKeyColumnKey,
        referencedTableKey: normalizeIdentifier(fkMatch[2] ?? ""),
        referencedColumnKey,
      },
    };
  }

  return /^(constraint|primary|unique|foreign)\b/i.test(definition) ? { constraint: null, relationship: null } : null;
}

function parseCreateIndexStatement(statement: string) {
  const match = statement.match(/^\s*create\s+(unique\s+)?index\s+([^\s]+)\s+on\s+([^\s(]+)\s*\(([^)]+)\)/i);
  if (!match) {
    return null;
  }

  return {
    tableKey: normalizeIdentifier(match[3] ?? ""),
    constraint: {
      key: normalizeIdentifier(match[2] ?? ""),
      type: match[1] ? TableConstraintType.UNIQUE : TableConstraintType.INDEX,
      name: normalizeIdentifier(match[2] ?? ""),
      columnKeys: splitIdentifierList(match[4] ?? ""),
    },
  };
}

function parseCommentStatement(statement: string): ParsedComment | null {
  const tableMatch = statement.match(/^\s*comment\s+on\s+table\s+(.+?)\s+is\s+('(?:''|[^'])*')\s*$/i);
  if (tableMatch) {
    return {
      kind: "table",
      tableKey: normalizeIdentifier(tableMatch[1] ?? ""),
      value: parseSqlStringLiteral(tableMatch[2] ?? ""),
    };
  }

  const columnMatch = statement.match(/^\s*comment\s+on\s+column\s+(.+?)\s+is\s+('(?:''|[^'])*')\s*$/i);
  if (columnMatch) {
    const qualifiedName = splitQualifiedIdentifier(columnMatch[1] ?? "");
    const columnKey = qualifiedName.at(-1) ?? "";
    const tableKey = qualifiedName.at(-2) ?? "";

    if (!tableKey || !columnKey) {
      return null;
    }

    return {
      columnKey,
      kind: "column",
      tableKey,
      value: parseSqlStringLiteral(columnMatch[2] ?? ""),
    };
  }

  return null;
}

function applyParsedComments(tables: Map<string, ErdExchangeDocument["tables"][number]>, comments: ParsedComment[]) {
  for (const comment of comments) {
    const table = tables.get(comment.tableKey);
    if (!table) {
      continue;
    }

    if (comment.kind === "table") {
      table.displayName = comment.value;
      table.description = comment.value;
      continue;
    }

    const column = table.columns.find((item) => item.key === comment.columnKey);
    if (column) {
      column.displayName = comment.value;
      column.description = comment.value;
    }
  }
}

function applyConstraintFlagsFromAllConstraints(columns: ParsedColumn[], constraints: ParsedConstraint[]) {
  for (const constraint of constraints) {
    applyConstraintFlags(columns, constraint);
  }
}

function applyConstraintFlags(columns: ParsedColumn[], constraint: ParsedConstraint) {
  for (const columnKey of constraint.columnKeys) {
    const column = columns.find((item) => item.key === columnKey);
    if (!column) {
      continue;
    }

    if (constraint.type === TableConstraintType.PRIMARY_KEY) {
      column.isPrimaryKey = true;
      column.nullable = false;
    }
    if (constraint.type === TableConstraintType.UNIQUE) {
      column.isUnique = true;
    }
    if (constraint.type === TableConstraintType.INDEX) {
      column.isIndexed = true;
    }
  }
}

function parseColumnType(rawType: string) {
  const match = rawType.match(/^(.+?)(?:\s*\(\s*(\d+)(?:\s*,\s*(\d+))?\s*\))?$/);
  return {
    name: (match?.[1] ?? rawType).trim().toUpperCase(),
    length: match?.[2] && !match[3] ? Number(match[2]) : null,
    precision: match?.[2] && match[3] ? Number(match[2]) : null,
    scale: match?.[3] ? Number(match[3]) : null,
  };
}

function parseDefaultValue(rest: string) {
  const match = rest.match(/\bdefault\s+((?:'[^']*')|(?:"[^"]*")|[^\s,]+)/i);
  return match?.[1] ?? null;
}

function splitSqlStatements(content: string) {
  return splitByDelimiter(content, ";");
}

function splitTopLevel(value: string) {
  return splitByDelimiter(value, ",");
}

function splitByDelimiter(value: string, delimiter: "," | ";") {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let quote: string | null = null;

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index] ?? "";
    const previous = value[index - 1] ?? "";

    if ((char === "'" || char === '"' || char === "`") && previous !== "\\") {
      quote = quote === char ? null : quote ?? char;
    }

    if (!quote) {
      if (char === "(") {
        depth += 1;
      } else if (char === ")") {
        depth = Math.max(0, depth - 1);
      } else if (char === delimiter && depth === 0) {
        parts.push(current.trim());
        current = "";
        continue;
      }
    }

    current += char;
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
}

function splitIdentifierList(value: string) {
  return splitTopLevel(value).map((item) => normalizeIdentifier(item)).filter(Boolean);
}

function splitQualifiedIdentifier(value: string) {
  return value.split(".").map((part) => normalizeIdentifier(part)).filter(Boolean);
}

function parseSqlStringLiteral(value: string) {
  return value.trim().replace(/^'/, "").replace(/'$/, "").replace(/''/g, "'");
}

function normalizeBaseName(sourceName: string) {
  const withoutPath = sourceName.split(/[\\/]/).pop() ?? sourceName;
  return withoutPath.replace(/\.(sql|ddl|txt)$/i, "").trim() || "DDL 가져오기";
}

function normalizeIdentifier(identifier: string) {
  return identifier
    .trim()
    .replace(/^["`[]/, "")
    .replace(/["`\]]$/, "")
    .replace(/^[\w-]+\./, "");
}

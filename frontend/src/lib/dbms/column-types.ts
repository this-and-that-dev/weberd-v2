export type ProjectDbmsType = "ORACLE" | "POSTGRESQL" | "MYSQL" | "MARIADB" | "CLICKHOUSE";

export type ColumnTypeOption = {
  label: string;
  value: string;
};

const clickHouseSingleInnerTypeTemplates = ["Array(T)", "Nullable(T)", "LowCardinality(T)"] as const;

export const dbmsDefaultColumnType: Record<ProjectDbmsType, string> = {
  POSTGRESQL: "varchar",
  MYSQL: "VARCHAR",
  MARIADB: "VARCHAR",
  ORACLE: "VARCHAR2",
  CLICKHOUSE: "String",
};

export const dbmsColumnTypeOptions: Record<ProjectDbmsType, ColumnTypeOption[]> = {
  POSTGRESQL: [
    "bigint",
    "integer",
    "smallint",
    "numeric",
    "decimal",
    "real",
    "double precision",
    "varchar",
    "char",
    "text",
    "date",
    "timestamp",
    "timestamptz",
    "boolean",
    "uuid",
    "jsonb",
  ].map(toOption),
  MYSQL: [
    "BIGINT",
    "INT",
    "SMALLINT",
    "TINYINT",
    "DECIMAL",
    "FLOAT",
    "DOUBLE",
    "VARCHAR",
    "CHAR",
    "TEXT",
    "DATE",
    "DATETIME",
    "TIMESTAMP",
    "BOOLEAN",
    "JSON",
  ].map(toOption),
  MARIADB: [
    "BIGINT",
    "INT",
    "SMALLINT",
    "TINYINT",
    "DECIMAL",
    "FLOAT",
    "DOUBLE",
    "VARCHAR",
    "CHAR",
    "TEXT",
    "DATE",
    "DATETIME",
    "TIMESTAMP",
    "BOOLEAN",
    "JSON",
  ].map(toOption),
  ORACLE: ["NUMBER", "VARCHAR2", "CHAR", "CLOB", "DATE", "TIMESTAMP", "BLOB"].map(toOption),
  CLICKHOUSE: [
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
  ].map(toOption),
};

function toOption(type: string): ColumnTypeOption {
  return {
    label: type,
    value: type,
  };
}

export function getColumnTypeOptions(dbmsType: ProjectDbmsType): ColumnTypeOption[] {
  return dbmsColumnTypeOptions[dbmsType];
}

export function getDefaultColumnType(dbmsType: ProjectDbmsType) {
  return dbmsDefaultColumnType[dbmsType];
}

export function isColumnTypeAllowed(dbmsType: ProjectDbmsType, type: string) {
  const normalizedType = normalizeColumnType(type);

  if (getColumnTypeOptions(dbmsType).some((option) => normalizeColumnType(option.value) === normalizedType)) {
    return true;
  }

  if (dbmsType !== "CLICKHOUSE") {
    return false;
  }

  const templateValue = parseColumnTypeTemplateValue(type);

  return Boolean(
    templateValue &&
      getColumnTypeTemplateInnerOptions(templateValue.templateType).some(
        (option) => normalizeColumnType(option.value) === normalizeColumnType(templateValue.innerType),
      ),
  );
}

function normalizeColumnType(type: string) {
  return type.trim().toLocaleLowerCase("en-US");
}

export function isColumnTypeTemplate(type: string) {
  return clickHouseSingleInnerTypeTemplates.some((templateType) => normalizeColumnType(templateType) === normalizeColumnType(type));
}

export function getColumnTypeTemplateInnerOptions(templateType: string): ColumnTypeOption[] {
  if (!isColumnTypeTemplate(templateType)) {
    return [];
  }

  return dbmsColumnTypeOptions.CLICKHOUSE.filter((option) => !isColumnTypeTemplate(option.value));
}

export function buildColumnTypeValue(templateType: string, innerType: string) {
  if (!isColumnTypeTemplate(templateType)) {
    return templateType;
  }

  return templateType.replace("T", innerType);
}

export function parseColumnTypeTemplateValue(type: string) {
  const trimmedType = type.trim();

  for (const templateType of clickHouseSingleInnerTypeTemplates) {
    const templatePrefix = templateType.slice(0, templateType.indexOf("("));
    const match = new RegExp(`^${escapeRegExp(templatePrefix)}\\((.+)\\)$`, "i").exec(trimmedType);

    if (match?.[1]) {
      return {
        innerType: match[1].trim(),
        templateType,
      };
    }
  }

  return null;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

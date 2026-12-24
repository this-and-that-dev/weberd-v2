export type DdlDbmsType = "MYSQL" | "MARIADB" | "POSTGRESQL" | "ORACLE" | "CLICKHOUSE";

export const DDL_DBMS_LABEL: Record<DdlDbmsType, string> = {
  MYSQL: "MySQL",
  MARIADB: "MariaDB",
  POSTGRESQL: "PostgreSQL",
  ORACLE: "Oracle",
  CLICKHOUSE: "ClickHouse",
};

export const DDL_DBMS_LIST: DdlDbmsType[] = ["MYSQL", "MARIADB", "POSTGRESQL", "ORACLE", "CLICKHOUSE"];

export type DdlExportColumn = {
  name: string;
  displayName?: string | null;
  description?: string | null;
  type: string;
  length?: string | null;
  scale?: string | null;
  notNull: boolean;
  isPrimaryKey: boolean;
  defaultValue?: string | null;
  clickhouseAttributes?: DdlExportClickHouseColumnAttribute[];
};

export type DdlExportClickHouseColumnAttributeKind = "MATERIALIZED" | "ALIAS" | "EPHEMERAL" | "CODEC" | "TTL";

export type DdlExportClickHouseColumnAttribute = {
  kind: DdlExportClickHouseColumnAttributeKind;
  expression: string;
  sortOrder: number;
};

export type DdlExportClickHouseOrderByKey = {
  columnId: string;
  name: string;
  sortOrder: number;
};

export type DdlExportTable = {
  id: string;
  name: string;
  displayName?: string | null;
  columns: DdlExportColumn[];
  clickhouseOrderByKeys?: DdlExportClickHouseOrderByKey[];
};

// DML 스크립트 생성 옵션
export type DmlScriptOptions = {
  // [INSERT] Section
  insertSection: boolean;
  insert: boolean;
  bulkInsert: boolean;
  insertOrReplace: boolean;
  insertOrIgnore: boolean;
  // [UPDATE] Section
  updateSection: boolean;
  updateByPk: boolean;
  updateAll: boolean;
  // [DELETE] Section
  deleteSection: boolean;
  deleteByPk: boolean;
  deleteAll: boolean;
  truncate: boolean;
  // [SELECT] Section
  selectSection: boolean;
  selectAll: boolean;
  selectByPk: boolean;
  selectColumns: boolean;
};

export const DEFAULT_DML_OPTIONS: DmlScriptOptions = {
  insertSection: false,
  insert: true,
  bulkInsert: false,
  insertOrReplace: false,
  insertOrIgnore: false,
  updateSection: false,
  updateByPk: true,
  updateAll: false,
  deleteSection: false,
  deleteByPk: true,
  deleteAll: false,
  truncate: false,
  selectSection: false,
  selectAll: true,
  selectByPk: false,
  selectColumns: false,
};

// DDL 스크립트 생성 옵션
export type DdlScriptOptions = {
  // [CREATE TABLE] Section
  createTableSection: boolean;
  dropTable: boolean;
  dropRefFk: boolean;
  dropFk: boolean;
  createTable: boolean;
  tableStorage: boolean;
  pkIndex: boolean;
  primaryKey: boolean;
  indexUsing: boolean;
  pkStorage: boolean;
  fk: boolean;
  uk: boolean;
  check: boolean;
  comment: boolean;
  // [CREATE VIEW] Section
  createViewSection: boolean;
  viewDrop: boolean;
  viewCreate: boolean;
  // [CREATE INDEX] Section
  createIndexSection: boolean;
  indexDrop: boolean;
  indexCreate: boolean;
  indexStorage: boolean;
  // [CONSTRAINT] Section
  constraintSection: boolean;
  constraintPk: boolean;
  constraintPkDrop: boolean;
  constraintPkAdd: boolean;
  constraintUk: boolean;
  constraintUkDrop: boolean;
  constraintUkAdd: boolean;
  constraintFk: boolean;
  constraintFkDrop: boolean;
  constraintFkAdd: boolean;
  constraintCheck: boolean;
  constraintCheckDrop: boolean;
  constraintCheckAdd: boolean;
  // [DROP TABLE] Section
  dropTableSection: boolean;
  // [COMMENT] Section
  commentSection: boolean;
};

// 스크린샷 기준 기본값 (파란색 체크 항목들)
export const DEFAULT_DDL_OPTIONS: DdlScriptOptions = {
  createTableSection: false,
  dropTable: true,
  dropRefFk: false,
  dropFk: false,
  createTable: true,
  tableStorage: true,
  pkIndex: true,
  primaryKey: true,
  indexUsing: true,
  pkStorage: true,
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

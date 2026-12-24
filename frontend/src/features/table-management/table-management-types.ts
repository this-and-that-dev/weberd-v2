import type { RelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route";

export type TableManagementTabKey = "table" | "columns" | "constraints" | "relationships";

export type TableManagementAction = (formData: FormData) => Promise<unknown>;

export type TableManagementDbmsType = "MYSQL" | "MARIADB" | "POSTGRESQL" | "ORACLE" | "CLICKHOUSE";

export type TableManagementTableDetails = {
  auxiliaryName: string;
  description: string;
  displayName: string;
  name: string;
};

export type TableManagementColumnData = {
  defaultValue: string;
  description: string;
  displayName: string;
  dbmsAttributes?: TableManagementColumnDbmsAttributeData[];
  id: string;
  isPrimaryKey: boolean;
  key: string;
  length: string;
  name: string;
  notNull: string;
  notNullValue: boolean;
  scale: string;
  sortOrder: number;
  type: string;
};

export type TableManagementColumnDbmsAttributeKind = "MATERIALIZED" | "ALIAS" | "EPHEMERAL" | "CODEC" | "TTL";

export type TableManagementColumnDbmsAttributeData = {
  kind: TableManagementColumnDbmsAttributeKind;
  expression: string;
  sortOrder: number;
};

export type TableManagementConstraintType = "PRIMARY_KEY" | "UNIQUE" | "INDEX";
export type TableManagementConstraintNameSource = "AUTO" | "MANUAL";

export type TableManagementConstraintColumnData = {
  id: string;
  displayName: string;
  name: string;
  sortOrder: number;
};

export type TableManagementConstraintData = {
  columns: TableManagementConstraintColumnData[];
  id: string;
  name: string;
  nameSource: TableManagementConstraintNameSource;
  type: TableManagementConstraintType;
};

export type TableManagementClickHouseOrderByKeyData = {
  columnId: string;
  name: string;
  sortOrder: number;
};

export type TableManagementConstraintNamingRuleData = {
  format: string | null;
  prefix: string;
  separator: string;
  type: TableManagementConstraintType;
};

export type TableManagementRelationshipData = {
  id: string;
  relationshipType: "MANY_TO_ONE" | "MANY_TO_MANY" | "ONE_TO_ONE";
  manyToManyGroupId: string | null;
  foreignKeyTableId: string;
  foreignKeyColumnId: string;
  referencedTableId: string;
  referencedColumnId: string;
  routeBendOffsetX?: number;
  routeBendOffsetY?: number;
  routeSourceOffsetY?: number;
  routeTargetOffsetX?: number;
  routeTargetOffsetY?: number;
  routeTargetCornerOffsetY?: number;
  routeWaypoints?: RelationshipRouteWaypoints | null;
  foreignKeyTable: {
    id: string;
    name: string;
    displayName: string;
  };
  foreignKeyColumn: {
    id: string;
    name: string;
  };
  referencedTable: {
    id: string;
    name: string;
    displayName: string;
  };
  referencedColumn: {
    id: string;
    name: string;
  };
};

export type TableManagementRelationshipTableData = {
  id: string;
  name: string;
  displayName: string;
  columns: Array<{
    id: string;
    name: string;
  }>;
};

export type TableManagementData = {
  auxiliaryName: string;
  clickhouseOrderByKeys: TableManagementClickHouseOrderByKeyData[];
  columns: TableManagementColumnData[];
  constraintNamingRules: TableManagementConstraintNamingRuleData[];
  constraints: TableManagementConstraintData[];
  dbmsType: TableManagementDbmsType;
  description: string;
  diagramId: string;
  displayName: string;
  folderId: string;
  id: string;
  name: string;
  projectId: string;
  relationshipTables: TableManagementRelationshipTableData[];
  relationships: TableManagementRelationshipData[];
  relationshipSummary: string;
};

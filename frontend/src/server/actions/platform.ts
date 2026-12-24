"use server";

import { randomBytes, randomUUID } from "node:crypto";
import {
  ColumnDbmsAttributeKind,
  ConstraintNameSource,
  Prisma,
  ProjectChangeActionType,
  ProjectChangeTargetType,
  ProjectRole,
  RelationshipType,
  TableConstraintType,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { normalizeCallbackUrl } from "@/lib/auth/callback-url";
import { isColumnTypeAllowed, type ProjectDbmsType } from "@/lib/dbms/column-types";
import {
  applyErdImportSelection,
  normalizeExchangeFormat,
  detectErdExchangeFormat,
  getImportBlockingIssueCountForSelection,
  MAX_ERD_IMPORT_FILE_SIZE_BYTES,
  MAX_ERD_IMPORT_FILE_SIZE_LABEL,
  normalizeImportDocumentsForProjectDbms,
  parseErdExchangeDocuments,
  type ErdExchangeDocument,
  type ErdExchangeFormat,
  type ErdImportSelection,
} from "@/lib/erd-file-exchange";
import { buildConstraintBulkRenamePlan } from "@/features/projects/constraint-naming-policy.mjs";
import { buildJoinTablePlan } from "@/features/projects/relationship-cardinality.mjs";
import {
  areRelationshipRouteWaypointsEqual,
  parseRelationshipRouteWaypoints,
} from "@/features/projects/canvas/orthogonal-relationship-route.mjs";
import { requireUser } from "@/server/auth/session";
import {
  addMemberSchema,
  arrangeDiagramSchema,
  bulkColumnSchema,
  bulkUpdateColumnsSchema,
  columnSchema,
  constraintSchema,
  createTextNoteSchema,
  deleteColumnSchema,
  deleteConstraintSchema,
  deleteFolderSchema,
  deleteProjectSchema,
  deleteRelationshipSchema,
  deleteTableSchema,
  deleteTextNoteSchema,
  duplicateTableSchema,
  folderSchema,
  importErdFileSchema,
  projectSchema,
  readForm,
  readFormList,
  relationshipSchema,
  removeMemberSchema,
  reorderColumnSchema,
  saveColumnGridSchema,
  saveColumnGridUpdateRowSchema,
  tableSchema,
  updateColumnSchema,
  updateConstraintNamingRulesSchema,
  updateFolderSchema,
  updateProjectSchema,
  updateProjectShareLinkSchema,
  updateRelationshipRouteSchema,
  updateTablePositionSchema,
  updateTablePositionsSchema,
  updateTableSchema,
  updateTextNoteSchema,
} from "@/server/actions/platform/schemas";
import {
  requireDeletedProjectOwner,
  requireProjectEditor,
  requireProjectOwner,
} from "@/server/projects/permissions";
import { createProjectChangeLog } from "@/server/projects/change-history";
import { recordProjectDiagnosticLog } from "@/server/projects/diagnostics";
import { validateMemberFolderEditLockToken } from "@/server/projects/presence";

function generateShareToken() {
  return randomBytes(24).toString("base64url");
}

type UploadedErdFile = {
  name: string;
  size: number;
  text: () => Promise<string>;
};

type CreatedFolderShellInput = {
  folder: {
    id: string;
    name: string;
    description: string | null;
    updatedAt: Date;
  };
  diagram: {
    id: string;
    name: string;
    description: string | null;
    updatedAt: Date;
  };
};

function readUploadedFile(value: FormDataEntryValue | null): UploadedErdFile | null {
  const isFileLike =
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    "size" in value &&
    "text" in value &&
    typeof value.name === "string" &&
    typeof value.size === "number" &&
    typeof value.text === "function";

  return isFileLike ? (value as unknown as UploadedErdFile) : null;
}

function parseImportDocuments(
  fileContent: string,
  candidateFormats: ErdExchangeFormat[],
  failImport: (message: string) => never,
  options?: {
    dbms: ProjectDbmsType;
    sourceName: string;
  },
) {
  let parseError: Error | null = null;

  for (const format of candidateFormats) {
    try {
      return parseErdExchangeDocuments(fileContent, format, options);
    } catch (error) {
      parseError = error instanceof Error ? error : new Error("ERD 파일을 파싱할 수 없습니다.");
    }
  }

  failImport(parseError?.message ?? "ERD 파일을 파싱할 수 없습니다.");
}

function parseImportSelection(
  selection: string | undefined,
  failImport: (message: string) => never,
): ErdImportSelection | null {
  if (!selection || selection.trim().length === 0) {
    return null;
  }

  try {
    const parsed = JSON.parse(selection) as ErdImportSelection;
    if (!Array.isArray(parsed.documents)) {
      failImport("가져오기 선택 범위를 확인하세요.");
    }

    return {
      documents: parsed.documents.map((documentSelection) => ({
        documentIndex: Number(documentSelection.documentIndex),
        tableKeys: Array.isArray(documentSelection.tableKeys)
          ? documentSelection.tableKeys.map((tableKey) => String(tableKey))
          : [],
      })).filter((documentSelection) => Number.isInteger(documentSelection.documentIndex)),
    };
  } catch (error) {
    if (error instanceof Error && error.message !== "가져오기 선택 범위를 확인하세요.") {
      failImport("가져오기 선택 범위를 확인하세요.");
    }

    throw error;
  }
}

function toCreatedProjectFolderShell({ diagram, folder }: CreatedFolderShellInput) {
  const latestUpdatedAt = diagram.updatedAt > folder.updatedAt ? diagram.updatedAt : folder.updatedAt;

  return {
    id: folder.id,
    name: folder.name,
    description: folder.description,
    updatedAt: folder.updatedAt,
    latestUpdatedAt,
    latestUpdatedBy: null,
    isErdLoaded: true,
    _count: {
      diagrams: 1,
    },
    diagrams: [
      {
        id: diagram.id,
        name: diagram.name,
        description: diagram.description,
        updatedAt: diagram.updatedAt,
        updatedBy: null,
        _count: {
          tables: 0,
          relationships: 0,
        },
        tables: [],
        relationships: [],
        textNotes: [],
      },
    ],
  };
}

function getColumnGridUpdateRows(
  formData: FormData,
  fallbackRow: z.infer<typeof saveColumnGridSchema>,
) {
  const updatedColumnIds = readFormList(formData, "updatedColumnId");

  if (updatedColumnIds.length === 0 && fallbackRow.columnId) {
    return [
      saveColumnGridUpdateRowSchema.parse({
        columnId: fallbackRow.columnId,
        name: fallbackRow.name,
        displayName: fallbackRow.displayName,
        type: fallbackRow.type,
        length: fallbackRow.length,
        scale: fallbackRow.scale,
        notNull: fallbackRow.notNull ? "on" : undefined,
        isPrimaryKey: fallbackRow.isPrimaryKey ? "on" : undefined,
        defaultValue: fallbackRow.defaultValue,
        description: fallbackRow.description,
      }),
    ];
  }

  return updatedColumnIds.map((columnId) =>
    saveColumnGridUpdateRowSchema.parse({
      columnId,
      name: formData.get(`name:${columnId}`),
      displayName: formData.get(`displayName:${columnId}`),
      type: formData.get(`type:${columnId}`),
      length: formData.get(`length:${columnId}`),
      scale: formData.get(`scale:${columnId}`),
      notNull: formData.get(`notNull:${columnId}`),
      isPrimaryKey: formData.get(`isPrimaryKey:${columnId}`),
      defaultValue: formData.get(`defaultValue:${columnId}`),
      description: formData.get(`description:${columnId}`),
    }),
  );
}

type ClickHouseColumnAttributeRow = {
  columnId: string;
  kind: ColumnDbmsAttributeKind;
  expression: string;
  sortOrder: number;
};

const clickHouseColumnAttributeKindValues = new Set<string>(Object.values(ColumnDbmsAttributeKind));
const clickHouseValueGenerationAttributeKinds = new Set<ColumnDbmsAttributeKind>([
  ColumnDbmsAttributeKind.MATERIALIZED,
  ColumnDbmsAttributeKind.ALIAS,
  ColumnDbmsAttributeKind.EPHEMERAL,
]);

function getClickHouseColumnAttributeRows(
  formData: FormData,
  columnIds: string[],
): ClickHouseColumnAttributeRow[] {
  return columnIds.flatMap((columnId) => {
    const kinds = formData.getAll(`clickhouseAttributeKind:${columnId}`);
    const expressions = formData.getAll(`clickhouseAttributeExpression:${columnId}`);
    const sortOrders = formData.getAll(`clickhouseAttributeSortOrder:${columnId}`);

    return kinds.flatMap((kindValue, index) => {
      const kind = kindValue.toString().trim();
      const expression = String(expressions[index] ?? "").trim();

      if (!kind && !expression) {
        return [];
      }

      if (!clickHouseColumnAttributeKindValues.has(kind)) {
        throw new Error("ClickHouse 컬럼 추가 속성 종류를 선택하세요.");
      }

      if (!expression) {
        throw new Error("ClickHouse 컬럼 추가 속성 표현식을 입력하세요.");
      }

      if (expression.length > 1000 || expression.includes("\0")) {
        throw new Error("ClickHouse 컬럼 추가 속성 표현식을 확인하세요.");
      }

      return [{
        columnId,
        kind: kind as ColumnDbmsAttributeKind,
        expression,
        sortOrder: Number(sortOrders[index] ?? index + 1) || index + 1,
      }];
    });
  });
}

function validateClickHouseColumnAttributes({
  attributes,
  defaultValue,
}: {
  attributes: ClickHouseColumnAttributeRow[];
  defaultValue?: string | null;
}) {
  const kindSet = new Set<ColumnDbmsAttributeKind>();

  for (const attribute of attributes) {
    if (kindSet.has(attribute.kind)) {
      throw new Error("ClickHouse 컬럼 추가 속성이 중복되었습니다.");
    }

    kindSet.add(attribute.kind);
  }

  const valueGenerationAttributes = attributes.filter((attribute) =>
    clickHouseValueGenerationAttributeKinds.has(attribute.kind),
  );

  if (valueGenerationAttributes.length > 1 || (valueGenerationAttributes.length > 0 && defaultValue?.trim())) {
    throw new Error("ClickHouse 컬럼 기본값과 값 생성 추가 속성은 함께 저장할 수 없습니다.");
  }
}

function columnDbmsAttributesSnapshot(
  attributes?: Array<{
    kind: ColumnDbmsAttributeKind | string;
    expression: string;
    sortOrder: number;
  }> | null,
) {
  return (attributes ?? [])
    .map((attribute) => ({
      kind: attribute.kind,
      expression: attribute.expression,
      sortOrder: attribute.sortOrder,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function appendQuery(path: string, query: Record<string, string>) {
  const queryEntries = Object.entries(query).filter(([, value]) => value !== undefined && value !== null && String(value) !== "");

  if (queryEntries.length === 0) {
    return path;
  }

  const [base, hash] = path.split("#");
  const search = new URLSearchParams(queryEntries).toString();
  const delimiter = base.includes("?") ? "&" : "?";
  const withQuery = `${base}${delimiter}${search}`;

  return hash ? `${withQuery}#${hash}` : withQuery;
}

function isSampleTableManagementReturnPath(returnTo: string) {
  return returnTo === "/sample/table-management" || returnTo.startsWith("/sample/table-management?") || returnTo.startsWith("/sample/table-management#");
}

function revalidateTableManagementPaths(projectId: string, returnTo?: string) {
  revalidatePath(`/projects/${projectId}`);

  if (returnTo && isSampleTableManagementReturnPath(returnTo)) {
    revalidatePath("/sample/table-management");
  }
}

function fail(path: string, message: string): never {
  redirect(appendQuery(path, { error: message }));
}

function failAction(isPanelMode: boolean, path: string, message: string): never {
  if (isPanelMode) {
    throw new Error(message);
  }

  fail(path, message);
}

async function recordProjectSaveDiagnosticFailure({
  actorId,
  diagramId,
  errorCode,
  folderId,
  message,
  operation,
  projectId,
  targetId,
  targetType,
}: {
  actorId?: string | null;
  diagramId?: string | null;
  errorCode: string;
  folderId?: string | null;
  message: string;
  operation: string;
  projectId: string;
  targetId?: string | null;
  targetType?: string | null;
}) {
  await recordProjectDiagnosticLog({
    actorId,
    category: "SAVE",
    diagramId,
    errorCode,
    folderId,
    level: "ERROR",
    message,
    operation,
    projectId,
    targetId,
    targetType,
  }).catch(() => undefined);
}

async function recordProjectSaveActionError({
  actorId,
  diagramId,
  error,
  folderId,
  operation,
  projectId,
  targetId,
  targetType,
}: {
  actorId?: string | null;
  diagramId?: string | null;
  error: unknown;
  folderId?: string | null;
  operation: string;
  projectId: string;
  targetId?: string | null;
  targetType?: string | null;
}) {
  const cause = getServerActionFailureCause(error);

  await recordProjectSaveDiagnosticFailure({
    actorId,
    diagramId,
    errorCode: cause.errorCode,
    folderId,
    message: `서버 저장 액션 실패 | 원인: ${cause.message}`,
    operation,
    projectId,
    targetId,
    targetType,
  });
}

function getServerActionFailureCause(error: unknown) {
  if (error instanceof z.ZodError) {
    return {
      errorCode: "VALIDATION_ZOD_ERROR",
      message: `Zod validation failed: ${error.issues[0]?.message ?? "입력값 형식이 올바르지 않습니다."}`,
    };
  }

  const errorRecord = error && typeof error === "object" ? error as Record<string, unknown> : null;
  const errorCode = typeof errorRecord?.code === "string" ? errorRecord.code : null;
  const message = error instanceof Error ? error.message : "";

  if (errorCode?.startsWith("P")) {
    return {
      errorCode: `PRISMA_${errorCode}`,
      message: `Prisma ${errorCode}: ${getPrismaFailureSummary(errorCode, message)}`,
    };
  }

  if (/can't reach database server|connection|pool|timeout|timed out|econnrefused|enotfound/i.test(message)) {
    return {
      errorCode: "DATABASE_CONNECTION_ERROR",
      message: "데이터베이스 연결 또는 커넥션 풀 처리 중 오류가 발생했습니다.",
    };
  }

  const name = error instanceof Error && error.name ? error.name : "Error";
  return {
    errorCode: "UNKNOWN_SERVER_ERROR",
    message: `${name}: ${message || "서버 저장 처리 중 알 수 없는 오류가 발생했습니다."}`,
  };
}

function getPrismaFailureSummary(errorCode: string, fallbackMessage: string) {
  const summaries: Record<string, string> = {
    P1001: "데이터베이스 서버에 연결할 수 없습니다.",
    P1002: "데이터베이스 연결 시간이 초과되었습니다.",
    P2002: "고유 제약 조건과 충돌했습니다.",
    P2003: "참조 무결성 제약 조건과 충돌했습니다.",
    P2025: "저장 대상 레코드를 찾지 못했습니다.",
  };

  return summaries[errorCode] ?? (fallbackMessage || "Prisma 처리 중 오류가 발생했습니다.");
}

async function assertCurrentFolderEditLockToken({
  editLockToken,
  folderId,
  isPanelMode,
  operation,
  projectId,
  returnTo,
  userId,
}: {
  editLockToken?: string | null;
  folderId: string;
  isPanelMode: boolean;
  operation: string;
  projectId: string;
  returnTo: string;
  userId: string;
}) {
  if (!isProjectEditLockEnforcementEnabled()) {
    return;
  }

  const isValidEditLock = await validateMemberFolderEditLockToken(projectId, userId, folderId, editLockToken);

  if (!isValidEditLock) {
    await recordProjectSaveDiagnosticFailure({
      actorId: userId,
      errorCode: "EDIT_LOCK_EXPIRED",
      folderId,
      message: "편집 권한이 만료되었거나 현재 편집 토큰과 일치하지 않습니다.",
      operation,
      projectId,
      targetId: folderId,
      targetType: "FOLDER",
    });
    failAction(isPanelMode, returnTo, "편집 권한이 만료되었습니다. 최신 내용을 다시 열어주세요.");
  }
}

async function assertCurrentFolderEditLockTokenFromForm({
  folderId,
  formData,
  isPanelMode,
  operation,
  projectId,
  returnTo,
  userId,
}: {
  folderId: string;
  formData: FormData;
  isPanelMode: boolean;
  operation: string;
  projectId: string;
  returnTo: string;
  userId: string;
}) {
  await assertCurrentFolderEditLockToken({
    editLockToken: formData.get("editLockToken")?.toString(),
    folderId,
    isPanelMode,
    operation,
    projectId,
    returnTo,
    userId,
  });
}

function isProjectEditLockEnforcementEnabled() {
  return process.env.EDIT_LOCK_ENFORCEMENT === "true";
}

function normalizeNameKey(name: string) {
  return name.trim().toLocaleLowerCase("ko-KR");
}

const defaultConstraintRulePrefixes: Record<TableConstraintType, string> = {
  [TableConstraintType.PRIMARY_KEY]: "PK",
  [TableConstraintType.UNIQUE]: "UK",
  [TableConstraintType.INDEX]: "IX",
};

function constraintTypeLabel(type: TableConstraintType) {
  if (type === TableConstraintType.PRIMARY_KEY) {
    return "PK";
  }

  if (type === TableConstraintType.UNIQUE) {
    return "UK";
  }

  return "INDEX";
}

const historyFieldLabels: Record<string, string> = {
  columns: "컬럼",
  defaultValue: "기본값",
  description: "설명",
  displayName: "속성명",
  height: "높이",
  isIndexed: "INDEX",
  isPrimaryKey: "PK",
  isUnique: "UK",
  length: "길이",
  name: "이름",
  notNull: "NOT NULL",
  positionX: "X 위치",
  positionY: "Y 위치",
  precision: "소수점",
  scale: "소수점",
  secondaryName: "보조명",
  sortOrder: "순서",
  type: "타입",
  width: "너비",
};

function normalizeHistoryValue(value: unknown) {
  return value === undefined || value === null || value === "" ? null : value;
}

function getChangedHistoryFields(before: unknown, after: unknown) {
  const beforeValue = before && typeof before === "object" && !Array.isArray(before) ? before as Record<string, unknown> : {};
  const afterValue = after && typeof after === "object" && !Array.isArray(after) ? after as Record<string, unknown> : {};
  const keys = Array.from(new Set([...Object.keys(beforeValue), ...Object.keys(afterValue)]));

  return keys
    .filter((key) => JSON.stringify(normalizeHistoryValue(beforeValue[key])) !== JSON.stringify(normalizeHistoryValue(afterValue[key])))
    .map((key) => historyFieldLabels[key] ?? key);
}

function getChangedFieldSummary(before: unknown, after: unknown) {
  const labels = getChangedHistoryFields(before, after);

  if (labels.length === 0) {
    return "";
  }

  const visibleLabels = labels.slice(0, 2).join(", ");
  return labels.length > 2 ? `${visibleLabels} 등` : visibleLabels;
}

function getHistorySummary({
  action,
  after,
  before,
  targetKind,
  targetName,
}: {
  action: string;
  after?: unknown;
  before?: unknown;
  targetKind: string;
  targetName: string;
}) {
  const changedFields = before === undefined || after === undefined ? "" : getChangedFieldSummary(before, after);
  const changedText = changedFields ? ` ${changedFields}` : "";

  return `${targetName} ${targetKind}${changedText} ${action}`;
}

function tableSnapshot(table: {
  name: string;
  displayName?: string | null;
  secondaryName?: string | null;
  description?: string | null;
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
}) {
  return {
    name: table.name,
    displayName: table.displayName ?? null,
    secondaryName: table.secondaryName ?? null,
    description: table.description ?? null,
    ...(table.positionX !== undefined ? { positionX: table.positionX } : {}),
    ...(table.positionY !== undefined ? { positionY: table.positionY } : {}),
    ...(table.width !== undefined ? { width: table.width } : {}),
    ...(table.height !== undefined ? { height: table.height } : {}),
  };
}

function getTablePlacementChangeActionType(change: { width?: number; height?: number }) {
  return change.width !== undefined || change.height !== undefined ? ProjectChangeActionType.RESIZE : ProjectChangeActionType.MOVE;
}

function getTablePlacementChangeSummary({
  tableCount,
  tableName,
  type,
}: {
  tableCount: number;
  tableName?: string;
  type: "MOVE" | "RESIZE";
}) {
  const actionText = type === ProjectChangeActionType.RESIZE ? "크기 조절" : "위치 이동";

  if (tableCount === 1 && tableName) {
    return `${tableName} 테이블 ${actionText}`;
  }

  return `${tableCount}개 테이블 ${actionText}`;
}

function getTableHistoryName(table: { name: string; displayName?: string | null }) {
  return table.name;
}

function getColumnHistoryName(table: { name: string; displayName?: string | null }, columnName: string) {
  return `${getTableHistoryName(table)}.${columnName}`;
}

function getConstraintHistoryName(table: { name: string; displayName?: string | null }, constraintName: string) {
  return `${getTableHistoryName(table)}.${constraintName}`;
}

function columnSnapshot(column: {
  name: string;
  displayName?: string | null;
  type: string;
  length?: number | null;
  precision?: number | null;
  scale?: number | null;
  notNull: boolean;
  defaultValue?: string | null;
  description?: string | null;
  isPrimaryKey?: boolean;
  isUnique?: boolean;
  isIndexed?: boolean;
  sortOrder?: number;
  dbmsAttributes?: Array<{
    kind: ColumnDbmsAttributeKind | string;
    expression: string;
    sortOrder: number;
  }> | null;
}) {
  return {
    name: column.name,
    displayName: column.displayName ?? null,
    type: column.type,
    length: column.length ?? null,
    precision: column.precision ?? null,
    scale: column.scale ?? null,
    notNull: column.notNull,
    defaultValue: column.defaultValue ?? null,
    description: column.description ?? null,
    ...(column.isPrimaryKey !== undefined ? { isPrimaryKey: column.isPrimaryKey } : {}),
    ...(column.isUnique !== undefined ? { isUnique: column.isUnique } : {}),
    ...(column.isIndexed !== undefined ? { isIndexed: column.isIndexed } : {}),
    ...(column.sortOrder !== undefined ? { sortOrder: column.sortOrder } : {}),
    dbmsAttributes: columnDbmsAttributesSnapshot(column.dbmsAttributes),
  };
}

function isSameChangeSnapshot(before: unknown, after: unknown) {
  return JSON.stringify(before) === JSON.stringify(after);
}

async function getTableManagementConstraints(tx: Prisma.TransactionClient, tableId: string) {
  const constraints = await tx.tableConstraint.findMany({
    where: {
      tableId,
    },
    include: {
      columns: {
        include: {
          column: {
            select: {
              id: true,
              displayName: true,
              name: true,
            },
          },
        },
        orderBy: {
          sortOrder: "asc",
        },
      },
    },
    orderBy: [
      {
        type: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
  });

  return constraints.map((constraint) => ({
    columns: constraint.columns.map((constraintColumn) => ({
      id: constraintColumn.columnId,
      displayName: constraintColumn.column.displayName ?? "",
      name: constraintColumn.column.name,
      sortOrder: constraintColumn.sortOrder,
    })),
    id: constraint.id,
    name: constraint.name,
    nameSource: constraint.nameSource,
    type: constraint.type,
  }));
}

async function syncColumnConstraintFlags(tx: Prisma.TransactionClient, tableId: string) {
  const [constraints, currentlyFlaggedColumns] = await Promise.all([
    tx.tableConstraint.findMany({
      where: {
        tableId,
      },
      include: {
        columns: true,
      },
    }),
    tx.columnDefinition.findMany({
      where: {
        tableId,
        OR: [
          {
            isPrimaryKey: true,
          },
          {
            isUnique: true,
          },
          {
            isIndexed: true,
          },
        ],
      },
      select: {
        id: true,
        isPrimaryKey: true,
        isUnique: true,
        isIndexed: true,
      },
    }),
  ]);
  const primaryKeyColumnIds = new Set<string>();
  const uniqueColumnIds = new Set<string>();
  const indexColumnIds = new Set<string>();

  for (const currentConstraint of constraints) {
    const targetColumnIds =
      currentConstraint.type === TableConstraintType.PRIMARY_KEY
        ? primaryKeyColumnIds
        : currentConstraint.type === TableConstraintType.UNIQUE
          ? uniqueColumnIds
          : indexColumnIds;

    for (const column of currentConstraint.columns) {
      targetColumnIds.add(column.columnId);
    }
  }

  const stalePrimaryKeyColumnIds = currentlyFlaggedColumns
    .filter((column) => column.isPrimaryKey && !primaryKeyColumnIds.has(column.id))
    .map((column) => column.id);
  const staleUniqueColumnIds = currentlyFlaggedColumns
    .filter((column) => column.isUnique && !uniqueColumnIds.has(column.id))
    .map((column) => column.id);
  const staleIndexColumnIds = currentlyFlaggedColumns
    .filter((column) => column.isIndexed && !indexColumnIds.has(column.id))
    .map((column) => column.id);
  const currentPrimaryKeyColumnIds = new Set(
    currentlyFlaggedColumns.filter((column) => column.isPrimaryKey).map((column) => column.id),
  );
  const currentUniqueColumnIds = new Set(
    currentlyFlaggedColumns.filter((column) => column.isUnique).map((column) => column.id),
  );
  const currentIndexColumnIds = new Set(
    currentlyFlaggedColumns.filter((column) => column.isIndexed).map((column) => column.id),
  );
  const missingPrimaryKeyColumnIds = [...primaryKeyColumnIds].filter((columnId) => !currentPrimaryKeyColumnIds.has(columnId));
  const missingUniqueColumnIds = [...uniqueColumnIds].filter((columnId) => !currentUniqueColumnIds.has(columnId));
  const missingIndexColumnIds = [...indexColumnIds].filter((columnId) => !currentIndexColumnIds.has(columnId));
  const flagUpdates: Prisma.PrismaPromise<Prisma.BatchPayload>[] = [];

  if (stalePrimaryKeyColumnIds.length > 0) {
    flagUpdates.push(tx.columnDefinition.updateMany({
      where: {
        id: {
          in: stalePrimaryKeyColumnIds,
        },
      },
      data: {
        isPrimaryKey: false,
      },
    }));
  }

  if (staleUniqueColumnIds.length > 0) {
    flagUpdates.push(tx.columnDefinition.updateMany({
      where: {
        id: {
          in: staleUniqueColumnIds,
        },
      },
      data: {
        isUnique: false,
      },
    }));
  }

  if (staleIndexColumnIds.length > 0) {
    flagUpdates.push(tx.columnDefinition.updateMany({
      where: {
        id: {
          in: staleIndexColumnIds,
        },
      },
      data: {
        isIndexed: false,
      },
    }));
  }

  if (missingPrimaryKeyColumnIds.length > 0) {
    flagUpdates.push(tx.columnDefinition.updateMany({
      where: {
        id: {
          in: missingPrimaryKeyColumnIds,
        },
      },
      data: {
        isPrimaryKey: true,
      },
    }));
  }

  if (missingUniqueColumnIds.length > 0) {
    flagUpdates.push(tx.columnDefinition.updateMany({
      where: {
        id: {
          in: missingUniqueColumnIds,
        },
      },
      data: {
        isUnique: true,
      },
    }));
  }

  if (missingIndexColumnIds.length > 0) {
    flagUpdates.push(tx.columnDefinition.updateMany({
      where: {
        id: {
          in: missingIndexColumnIds,
        },
      },
      data: {
        isIndexed: true,
      },
    }));
  }

  await Promise.all(flagUpdates);
}

async function syncPrimaryKeyConstraintFromColumnKeys(
  tx: Prisma.TransactionClient,
  {
    actorId,
    isPanelMode,
    nextPrimaryKeyColumnIds,
    projectId,
    removePrimaryKeyColumnIds,
    returnTo,
    table,
    tableId,
  }: {
    actorId: string;
    isPanelMode: boolean;
    nextPrimaryKeyColumnIds: string[];
    projectId: string;
    removePrimaryKeyColumnIds: string[];
    returnTo: string;
    table: { name: string; displayName?: string | null };
    tableId: string;
  },
) {
  const existingPrimaryKeyConstraint = await tx.tableConstraint.findFirst({
    where: {
      tableId,
      type: TableConstraintType.PRIMARY_KEY,
    },
    include: {
      columns: {
        include: {
          column: {
            select: {
              name: true,
            },
          },
        },
        orderBy: {
          sortOrder: "asc",
        },
      },
    },
  });
  const isChangingPrimaryKey = nextPrimaryKeyColumnIds.length > 0 || removePrimaryKeyColumnIds.length > 0;

  if (!isChangingPrimaryKey) {
    await syncColumnConstraintFlags(tx, tableId);
    return getTableManagementConstraints(tx, tableId);
  }

  const removedColumnIdSet = new Set(removePrimaryKeyColumnIds);
  const nextPrimaryKeyColumnIdSet = new Set([
    ...(existingPrimaryKeyConstraint?.columns.map((column) => column.columnId) ?? []),
    ...nextPrimaryKeyColumnIds,
  ]);

  for (const columnId of removedColumnIdSet) {
    nextPrimaryKeyColumnIdSet.delete(columnId);
  }

  const tableColumns = await tx.columnDefinition.findMany({
    where: {
      id: {
        in: [...nextPrimaryKeyColumnIdSet],
      },
      tableId,
    },
    orderBy: [
      {
        sortOrder: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
    select: {
      id: true,
      name: true,
    },
  });
  const orderedPrimaryKeyColumnIds = tableColumns.map((column) => column.id);
  const orderedPrimaryKeyColumnNames = tableColumns.map((column) => column.name);

  if (orderedPrimaryKeyColumnIds.length > 0) {
    const autoPrimaryKeyName = await buildConstraintNameWithClient(
      tx,
      projectId,
      tableId,
      table.name,
      TableConstraintType.PRIMARY_KEY,
      orderedPrimaryKeyColumnNames,
      existingPrimaryKeyConstraint?.id,
    );
    const constraintName =
      existingPrimaryKeyConstraint?.nameSource === ConstraintNameSource.MANUAL
        ? existingPrimaryKeyConstraint.name
        : autoPrimaryKeyName;
    const nameKey = normalizeNameKey(constraintName);
    const duplicatedConstraint = await tx.tableConstraint.findFirst({
      where: {
        tableId,
        nameKey,
        ...(existingPrimaryKeyConstraint
          ? {
              id: {
                not: existingPrimaryKeyConstraint.id,
              },
            }
          : {}),
      },
    });

    if (duplicatedConstraint) {
      failAction(isPanelMode, returnTo, "같은 테이블에 이미 사용 중인 제약조건 이름입니다.");
    }

    const previousColumnIds = existingPrimaryKeyConstraint?.columns.map((column) => column.columnId) ?? [];
    const shouldUpdateConstraint =
      !existingPrimaryKeyConstraint ||
      existingPrimaryKeyConstraint.name !== constraintName ||
      previousColumnIds.join("|") !== orderedPrimaryKeyColumnIds.join("|");
    const beforeSnapshot = existingPrimaryKeyConstraint
      ? {
          name: existingPrimaryKeyConstraint.name,
          type: existingPrimaryKeyConstraint.type,
          columns: existingPrimaryKeyConstraint.columns.map((column) => column.column.name),
        }
      : null;
    const constraint = existingPrimaryKeyConstraint
      ? await tx.tableConstraint.update({
          where: {
            id: existingPrimaryKeyConstraint.id,
          },
          data: {
            name: constraintName,
            nameKey,
            type: TableConstraintType.PRIMARY_KEY,
            nameSource: existingPrimaryKeyConstraint.nameSource,
          },
        })
      : await tx.tableConstraint.create({
          data: {
            projectId,
            tableId,
            name: constraintName,
            nameKey,
            type: TableConstraintType.PRIMARY_KEY,
            nameSource: ConstraintNameSource.AUTO,
          },
        });

    await tx.tableConstraintColumn.deleteMany({
      where: {
        constraintId: constraint.id,
      },
    });
    await tx.tableConstraintColumn.createMany({
      data: orderedPrimaryKeyColumnIds.map((columnId, index) => ({
        constraintId: constraint.id,
        columnId,
        sortOrder: index + 1,
      })),
    });

    if (shouldUpdateConstraint) {
      const afterSnapshot = {
        name: constraint.name,
        type: constraint.type,
        columns: orderedPrimaryKeyColumnNames,
      };

      await createProjectChangeLog(tx, {
        projectId,
        actorId,
        targetType: ProjectChangeTargetType.CONSTRAINT,
        targetId: constraint.id,
        targetName: getConstraintHistoryName(table, constraint.name),
        actionType: existingPrimaryKeyConstraint ? ProjectChangeActionType.UPDATE : ProjectChangeActionType.CREATE,
        summary: getHistorySummary({
          targetName: getConstraintHistoryName(table, constraint.name),
          targetKind: `${constraintTypeLabel(constraint.type)} 제약조건`,
          action: existingPrimaryKeyConstraint ? "수정" : "생성",
          ...(existingPrimaryKeyConstraint ? { before: beforeSnapshot, after: afterSnapshot } : {}),
        }),
        before: beforeSnapshot,
        after: afterSnapshot,
      });
    }
  } else if (existingPrimaryKeyConstraint) {
    const beforeSnapshot = {
      name: existingPrimaryKeyConstraint.name,
      type: existingPrimaryKeyConstraint.type,
      columns: existingPrimaryKeyConstraint.columns.map((column) => column.column.name),
    };

    await tx.tableConstraint.delete({
      where: {
        id: existingPrimaryKeyConstraint.id,
      },
    });
    await createProjectChangeLog(tx, {
      projectId,
      actorId,
      targetType: ProjectChangeTargetType.CONSTRAINT,
      targetId: existingPrimaryKeyConstraint.id,
      targetName: getConstraintHistoryName(table, existingPrimaryKeyConstraint.name),
      actionType: ProjectChangeActionType.DELETE,
      summary: getHistorySummary({
        targetName: getConstraintHistoryName(table, existingPrimaryKeyConstraint.name),
        targetKind: `${constraintTypeLabel(existingPrimaryKeyConstraint.type)} 제약조건`,
        action: "삭제",
      }),
      before: beforeSnapshot,
    });
  }

  await syncColumnConstraintFlags(tx, tableId);

  return getTableManagementConstraints(tx, tableId);
}

function relationshipName(relationship: {
  foreignKeyTable?: { name: string } | null;
  foreignKeyColumn?: { name: string } | null;
  referencedTable?: { name: string } | null;
  referencedColumn?: { name: string } | null;
}) {
  return `${relationship.foreignKeyTable?.name ?? "알 수 없음"}.${relationship.foreignKeyColumn?.name ?? "알 수 없음"} -> ${
    relationship.referencedTable?.name ?? "알 수 없음"
  }.${relationship.referencedColumn?.name ?? "알 수 없음"}`;
}

function relationshipEndpointName(table: { name: string }, column: { name: string }) {
  return `${table.name}.${column.name}`;
}

function getNextDuplicatedTableName(sourceName: string, existingNames: Set<string>) {
  let index = 1;
  let nextName = `${sourceName}_${index}`;

  while (existingNames.has(nextName)) {
    index += 1;
    nextName = `${sourceName}_${index}`;
  }

  return nextName;
}

function toDuplicatedTableResult(table: {
  id: string;
  name: string;
  displayName: string | null;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  columns: {
    id: string;
    name: string;
    displayName: string | null;
    type: string;
    length: number | null;
    precision: number | null;
    scale: number | null;
    notNull: boolean;
    isPrimaryKey: boolean;
    isUnique: boolean;
    isIndexed: boolean;
  }[];
}) {
  return {
    id: table.id,
    name: table.name,
    displayName: table.displayName,
    positionX: table.positionX,
    positionY: table.positionY,
    width: table.width,
    height: table.height,
    columns: table.columns.map((column) => ({
      id: column.id,
      name: column.name,
      displayName: column.displayName,
      type: column.type,
      length: column.length,
      precision: column.precision,
      scale: column.scale,
      notNull: column.notNull,
      isPrimaryKey: column.isPrimaryKey,
      isUnique: column.isUnique,
      isIndexed: column.isIndexed,
    })),
  };
}

function constraintNamingRuleSnapshot(
  rules: {
    type: TableConstraintType;
    prefix: string;
    separator: string;
    format?: string | null;
  }[],
) {
  return Object.fromEntries(
    Object.values(TableConstraintType).map((type) => {
      const rule = rules.find((namingRule) => namingRule.type === type);
      return [
        type,
        {
          prefix: rule?.prefix ?? defaultConstraintRulePrefixes[type],
          separator: rule?.separator ?? "_",
          format: rule?.format ?? null,
        },
      ];
    }),
  );
}

async function ensureConstraintNamingRulesWithClient(client: Prisma.TransactionClient | typeof prisma, projectId: string) {
  const existingRules = await client.projectConstraintNamingRule.findMany({
    where: {
      projectId,
    },
    select: {
      type: true,
      format: true,
    },
  });
  const existingTypes = new Set(existingRules.map((rule) => rule.type));
  const missingRules = Object.values(TableConstraintType)
    .filter((type) => !existingTypes.has(type))
    .map((type) => ({
      projectId,
      type,
      prefix: defaultConstraintRulePrefixes[type],
      separator: "_",
      format: buildDefaultConstraintRuleFormat(type),
    }));

  if (missingRules.length > 0) {
    await client.projectConstraintNamingRule.createMany({
      data: missingRules,
      skipDuplicates: true,
    });
  }
}

async function ensureConstraintNamingRules(projectId: string) {
  await ensureConstraintNamingRulesWithClient(prisma, projectId);
}

async function buildConstraintNameWithClient(
  client: Prisma.TransactionClient | typeof prisma,
  projectId: string,
  tableId: string,
  tableName: string,
  type: TableConstraintType,
  columnNames: string[],
  constraintId?: string,
) {
  await ensureConstraintNamingRulesWithClient(client, projectId);

  const rule = await client.projectConstraintNamingRule.findUnique({
    where: {
      projectId_type: {
        projectId,
        type,
      },
    },
  });
  const separator = rule?.separator ?? "_";
  const prefix = rule?.prefix ?? defaultConstraintRulePrefixes[type];
  const format = rule?.format ?? buildDefaultConstraintRuleFormat(type, prefix, separator);

  if (type === TableConstraintType.INDEX) {
    const existingIndexConstraints = await client.tableConstraint.findMany({
      where: {
        tableId,
        type: TableConstraintType.INDEX,
      },
      orderBy: {
        createdAt: "asc",
      },
      select: {
        id: true,
      },
    });
    const existingIndex = constraintId ? existingIndexConstraints.findIndex((constraint) => constraint.id === constraintId) + 1 : 0;
    const nextIndexNumber = existingIndex > 0 ? existingIndex : existingIndexConstraints.length + 1;

    return fillConstraintRuleFormat(format, tableName, [], separator, nextIndexNumber);
  }

  return fillConstraintRuleFormat(format, tableName, type === TableConstraintType.UNIQUE ? columnNames : [], separator, 0);
}

async function buildConstraintName(
  projectId: string,
  tableId: string,
  tableName: string,
  type: TableConstraintType,
  columnNames: string[],
  constraintId?: string,
) {
  return buildConstraintNameWithClient(prisma, projectId, tableId, tableName, type, columnNames, constraintId);
}

function buildDefaultConstraintRuleFormat(
  type: TableConstraintType,
  prefix = defaultConstraintRulePrefixes[type],
  separator = "_",
) {
  if (type === TableConstraintType.PRIMARY_KEY) {
    return [prefix, "${TABLE}"].filter(Boolean).join(separator);
  }

  if (type === TableConstraintType.UNIQUE) {
    return [prefix, "${TABLE}"].filter(Boolean).join(separator);
  }

  return [prefix, "${TABLE}", "${N:02d}"].filter(Boolean).join(separator);
}

function fillConstraintRuleFormat(format: string, tableName: string, columnNames: string[], separator: string, indexNumber: number) {
  return format
    .replaceAll("${TABLE}", tableName)
    .replaceAll("${COLUMNS}", columnNames.join(separator))
    .replaceAll("${N:02d}", String(indexNumber).padStart(2, "0"));
}

async function ensureFolderDiagram(projectId: string, folderId: string, userId: string) {
  const folder = await prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId,
    },
    include: {
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        take: 1,
      },
    },
  });

  if (!folder) {
    return null;
  }

  const [diagram] = folder.diagrams;
  if (diagram) {
    return diagram;
  }

  return prisma.diagram.create({
    data: {
      projectId,
      folderId,
      name: folder.name,
      description: folder.description,
      createdById: userId,
      updatedById: userId,
    },
  });
}

async function isTableNameDuplicated(diagramId: string, name: string, exceptTableId?: string) {
  const tables = await prisma.tableNode.findMany({
    where: {
      diagramId,
      ...(exceptTableId
        ? {
            id: {
              not: exceptTableId,
            },
          }
        : {}),
    },
    select: {
      name: true,
    },
  });

  const nameKey = normalizeNameKey(name);

  return tables.some((table) => normalizeNameKey(table.name) === nameKey);
}

async function isColumnNameDuplicated(tableId: string, name: string, exceptColumnId?: string) {
  const columns = await prisma.columnDefinition.findMany({
    where: {
      tableId,
      ...(exceptColumnId
        ? {
            id: {
              not: exceptColumnId,
            },
          }
        : {}),
    },
    select: {
      name: true,
    },
  });

  const nameKey = normalizeNameKey(name);

  return columns.some((column) => normalizeNameKey(column.name) === nameKey);
}

function resolveColumnTypeMetrics(type: string, length: number | null | undefined, scale: number | null | undefined) {
  const normalizedType = type.trim().toLocaleLowerCase("en-US");

  if (normalizedType === "decimal" || normalizedType === "numeric") {
    return {
      length: null,
      precision: length ?? null,
      scale: scale ?? null,
    };
  }

  return {
    length: length ?? null,
    precision: null,
    scale: null,
  };
}

async function assertColumnTypeAllowedForProject(projectId: string, type: string, fallbackPath: string) {
  const project = await prisma.project.findUnique({
    where: {
      id: projectId,
    },
    select: {
      dbmsType: true,
    },
  });

  if (!project) {
    fail(fallbackPath, "프로젝트를 찾을 수 없습니다.");
  }

  if (!isColumnTypeAllowed(project.dbmsType as ProjectDbmsType, type)) {
    fail(fallbackPath, "현재 프로젝트 DBMS에서 지원하지 않는 컬럼 타입입니다.");
  }
}

function validateImportDocument(document: ErdExchangeDocument, failImport: (message: string) => never) {
  const tableKeys = new Set<string>();
  const tableNames = new Set<string>();

  for (const table of document.tables) {
    const tableKey = normalizeNameKey(table.key);
    const tableNameKey = normalizeNameKey(table.name);

    if (tableKeys.has(tableKey)) {
      failImport("가져오기 파일에 중복된 테이블 key가 있습니다.");
    }

    if (tableNames.has(tableNameKey)) {
      failImport("가져오기 파일에 중복된 테이블명이 있습니다.");
    }

    tableKeys.add(tableKey);
    tableNames.add(tableNameKey);

    const columnKeys = new Set<string>();
    const columnNames = new Set<string>();
    const constraintNames = new Set<string>();

    for (const column of table.columns) {
      const columnKey = normalizeNameKey(column.key);
      const columnNameKey = normalizeNameKey(column.name);

      if (columnKeys.has(columnKey)) {
        failImport(`테이블 ${table.name}에 중복된 컬럼 key가 있습니다.`);
      }

      if (columnNames.has(columnNameKey)) {
        failImport(`테이블 ${table.name}에 중복된 컬럼명이 있습니다.`);
      }

      columnKeys.add(columnKey);
      columnNames.add(columnNameKey);
    }

    for (const constraint of table.constraints) {
      const constraintNameKey = normalizeNameKey(constraint.name);

      if (constraintNames.has(constraintNameKey)) {
        failImport(`테이블 ${table.name}에 중복된 제약조건명이 있습니다.`);
      }

      if (constraint.columnKeys.some((columnKey) => !columnKeys.has(normalizeNameKey(columnKey)))) {
        failImport(`제약조건 ${constraint.name}에 없는 컬럼 key가 포함되어 있습니다.`);
      }

      constraintNames.add(constraintNameKey);
    }
  }
}

export async function createProjectAction(formData: FormData) {
  const user = await requireUser("/projects/new");
  const parsed = projectSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/projects/new", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const legacyInitialMemberIds = Array.from(
    new Set(
      formData
        .getAll("initialMemberIds")
        .map((memberId) => String(memberId).trim())
        .filter(Boolean),
    ),
  );

  let initialEditorMemberIds = Array.from(
    new Set(
      formData
        .getAll("initialEditorMemberIds")
        .map((memberId) => String(memberId).trim())
        .filter(Boolean),
    ),
  );

  if (initialEditorMemberIds.length === 0) {
    initialEditorMemberIds = [...new Set(legacyInitialMemberIds)];
  }

  const resolvedInitialMemberIds = [...new Set(initialEditorMemberIds)];

  const initialMembers =
    resolvedInitialMemberIds.length > 0
      ? await prisma.user.findMany({
          where: {
            id: {
              in: resolvedInitialMemberIds,
            },
          },
          select: {
            id: true,
          },
        })
      : [];

  if (initialMembers.length !== resolvedInitialMemberIds.length) {
    fail("/projects/new", "초기 멤버로 추가할 가입된 사용자를 찾을 수 없습니다.");
  }

  if (resolvedInitialMemberIds.includes(user.id)) {
    fail("/projects/new", "생성자는 자동으로 소유자가 되므로 초기 멤버로 다시 추가할 수 없습니다.");
  }

  const project = await prisma.$transaction(async (tx) => {
    const createdProject = await tx.project.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        dbmsType: parsed.data.dbmsType,
        shareToken: generateShareToken(),
      },
    });

    await tx.projectMember.create({
      data: {
        projectId: createdProject.id,
        userId: user.id,
        role: ProjectRole.OWNER,
      },
    });

    if (initialMembers.length > 0) {
      await tx.projectMember.createMany({
        data: initialMembers.map((member) => ({
          projectId: createdProject.id,
          userId: member.id,
          role: ProjectRole.EDITOR,
        })),
      });
    }

    await tx.projectConstraintNamingRule.createMany({
      data: Object.values(TableConstraintType).map((type) => ({
        projectId: createdProject.id,
        type,
        prefix: defaultConstraintRulePrefixes[type],
        separator: "_",
        format: buildDefaultConstraintRuleFormat(type),
      })),
      skipDuplicates: true,
    });

    await createProjectChangeLog(tx, {
      projectId: createdProject.id,
      actorId: user.id,
      targetType: ProjectChangeTargetType.PROJECT,
      targetId: createdProject.id,
      targetName: createdProject.name,
      actionType: ProjectChangeActionType.CREATE,
      summary: getHistorySummary({ targetName: createdProject.name, targetKind: "프로젝트", action: "생성" }),
      after: {
        name: createdProject.name,
        description: createdProject.description,
        dbmsType: createdProject.dbmsType,
      },
    });

    return createdProject;
  });

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/dashboard");
  redirect(`/projects/${project.id}`);
}

export async function updateProjectAction(formData: FormData) {
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = updateProjectSchema.safeParse({
    ...readForm(formData),
    returnTo: returnToFromForm,
  });

  const fallbackProjectPath = parsed.success ? `/projects/${parsed.data.projectId}` : "/";
  const redirectBase = parsed.success
    ? parsed.data.returnTo || fallbackProjectPath
    : returnToFromForm || fallbackProjectPath;

  if (!parsed.success) {
    fail(redirectBase, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectOwner(parsed.data.projectId, user.id);

  const editorMemberIds = readFormList(formData, "editorMemberIds").length
    ? readFormList(formData, "editorMemberIds")
    : readFormList(formData, "initialEditorMemberIds");

  const requestedEditorMemberIds = new Set(editorMemberIds);

  const projectMembers = await prisma.projectMember.findMany({
    where: {
      projectId: parsed.data.projectId,
    },
    select: {
      userId: true,
      role: true,
    },
  });

  const owner = projectMembers.find((member) => member.role === "OWNER");
  const currentEditorMemberIds = new Set(projectMembers.filter((member) => member.role === "EDITOR").map((member) => member.userId));

  const requestedAllMemberIds = [...new Set(requestedEditorMemberIds)];

  if (owner && requestedAllMemberIds.includes(owner.userId)) {
    fail(redirectBase, "소유자는 제외할 수 없어 프로젝트 멤버에서 제거할 수 없습니다.");
  }

  if (requestedAllMemberIds.length > 0) {
    const foundMembers = await prisma.user.findMany({
      where: {
        id: {
          in: requestedAllMemberIds,
        },
      },
      select: {
        id: true,
      },
    });

    if (foundMembers.length !== requestedAllMemberIds.length) {
      fail(redirectBase, "추가하려는 멤버를 확인할 수 없습니다.");
    }
  }

  const editorMembersToAdd = [...requestedEditorMemberIds].filter((memberId) => !currentEditorMemberIds.has(memberId));
  const editorMembersToRemove = [...currentEditorMemberIds].filter((memberId) => !requestedEditorMemberIds.has(memberId));

  const memberCreateEntries: {
    projectId: string;
    userId: string;
    role: ProjectRole;
  }[] = [];

  editorMembersToAdd.forEach((memberId) => {
    memberCreateEntries.push({
      projectId: parsed.data.projectId,
      userId: memberId,
      role: ProjectRole.EDITOR,
    });
  });

  const beforeProject = await prisma.project.findUnique({
    where: {
      id: parsed.data.projectId,
    },
    select: {
      id: true,
      name: true,
      description: true,
    },
  });

  if (!beforeProject) {
    fail(redirectBase, "프로젝트를 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    const updatedProject = await tx.project.update({
      where: {
        id: parsed.data.projectId,
      },
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
      },
    });

    const beforeSnapshot = {
      name: beforeProject.name,
      description: beforeProject.description,
    };
    const afterSnapshot = {
      name: updatedProject.name,
      description: updatedProject.description,
    };

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.PROJECT,
      targetId: parsed.data.projectId,
      targetName: updatedProject.name,
      actionType: ProjectChangeActionType.UPDATE,
      summary: getHistorySummary({
        targetName: updatedProject.name,
        targetKind: "프로젝트",
        action: "수정",
        before: beforeSnapshot,
        after: afterSnapshot,
      }),
      before: beforeSnapshot,
      after: afterSnapshot,
    });

    const removingMembers = editorMembersToRemove;
    if (removingMembers.length > 0) {
      await tx.projectMember.deleteMany({
        where: {
          projectId: parsed.data.projectId,
          userId: {
            in: removingMembers,
          },
          role: ProjectRole.EDITOR,
        },
      });
    }

    if (memberCreateEntries.length > 0) {
      await tx.projectMember.createMany({
        data: memberCreateEntries,
        skipDuplicates: true,
      });
    }
  });

  revalidatePath("/");
  revalidatePath(`/projects/${parsed.data.projectId}`);
  redirect(appendQuery(redirectBase, { saved: "1" }));
}

export async function updateProjectShareLinkAction(formData: FormData) {
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = updateProjectShareLinkSchema.safeParse({
    ...readForm(formData),
    isShareEnabled: formData.get("isShareEnabled") ?? "false",
    returnTo: returnToFromForm,
  });
  const fallbackProjectPath = parsed.success ? `/projects/${parsed.data.projectId}` : "/";
  const redirectPath = returnToFromForm || fallbackProjectPath;

  if (!parsed.success) {
    fail(redirectPath, parsed.error.issues[0]?.message ?? "공유 설정을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectOwner(parsed.data.projectId, user.id);

  await prisma.project.update({
    where: {
      id: parsed.data.projectId,
    },
    data: {
      isShareEnabled: parsed.data.isShareEnabled,
    },
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath(`/projects/${parsed.data.projectId}/edit`);
  redirect(redirectPath);
}

export async function updateConstraintNamingRulesAction(formData: FormData) {
  const parsed = updateConstraintNamingRulesSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "제약조건 기본 설정을 확인하세요.",
    };
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}/edit`);
  await requireProjectOwner(parsed.data.projectId, user.id);
  await ensureConstraintNamingRules(parsed.data.projectId);

  const beforeRules = await prisma.projectConstraintNamingRule.findMany({
    where: {
      projectId: parsed.data.projectId,
    },
    select: {
      format: true,
      prefix: true,
      separator: true,
      type: true,
    },
  });
  const tables = await prisma.tableNode.findMany({
    where: {
      projectId: parsed.data.projectId,
    },
    orderBy: {
      createdAt: "asc",
    },
    select: {
      id: true,
      name: true,
      constraints: {
        orderBy: {
          createdAt: "asc",
        },
        select: {
          id: true,
          type: true,
          columns: {
            orderBy: {
              sortOrder: "asc",
            },
            select: {
              sortOrder: true,
              column: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });
  const nextRules: Record<TableConstraintType, { prefix: string; separator: string; format: string }> = {
    [TableConstraintType.PRIMARY_KEY]: {
      prefix: parsed.data.pkPrefix,
      separator: parsed.data.separator,
      format: parsed.data.pkFormat,
    },
    [TableConstraintType.UNIQUE]: {
      prefix: parsed.data.ukPrefix,
      separator: parsed.data.separator,
      format: parsed.data.ukFormat,
    },
    [TableConstraintType.INDEX]: {
      prefix: parsed.data.indexPrefix,
      separator: parsed.data.separator,
      format: parsed.data.indexFormat,
    },
  };
  const nextRuleList = Object.values(TableConstraintType).map((type) => ({
    type,
    prefix: nextRules[type].prefix,
    separator: nextRules[type].separator,
    format: nextRules[type].format,
  }));
  const renamePlan = buildConstraintBulkRenamePlan(
    tables.map((table) => ({
      id: table.id,
      name: table.name,
      constraints: table.constraints.map((constraint) => ({
        id: constraint.id,
        type: constraint.type,
        columns: constraint.columns.map((constraintColumn) => ({
          name: constraintColumn.column.name,
          sortOrder: constraintColumn.sortOrder,
        })),
      })),
    })),
    nextRuleList,
  );

  await prisma.$transaction(async (tx) => {
    for (const type of Object.values(TableConstraintType)) {
      await tx.projectConstraintNamingRule.upsert({
        where: {
          projectId_type: {
            projectId: parsed.data.projectId,
            type,
          },
        },
        create: {
          projectId: parsed.data.projectId,
          type,
          prefix: nextRules[type].prefix,
          separator: nextRules[type].separator,
          format: nextRules[type].format,
          nameSource: ConstraintNameSource.MANUAL,
        },
        update: {
          prefix: nextRules[type].prefix,
          separator: nextRules[type].separator,
          format: nextRules[type].format,
          nameSource: ConstraintNameSource.MANUAL,
        },
      });
    }

    for (const planItem of renamePlan) {
      const temporaryName = `__RENAMING_${planItem.constraintId}`;
      await tx.tableConstraint.update({
        where: {
          id: planItem.constraintId,
        },
        data: {
          name: temporaryName,
          nameKey: normalizeNameKey(temporaryName),
        },
      });
    }

    for (const planItem of renamePlan) {
      await tx.tableConstraint.update({
        where: {
          id: planItem.constraintId,
        },
        data: {
          name: planItem.nextName,
          nameKey: normalizeNameKey(planItem.nextName),
          nameSource: ConstraintNameSource.AUTO,
        },
      });
    }

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.PROJECT,
      targetId: parsed.data.projectId,
      targetName: "제약조건 기본 설정",
      actionType: ProjectChangeActionType.UPDATE,
      summary: getHistorySummary({ targetName: "제약조건 기본 설정", targetKind: "프로젝트 설정", action: "수정" }),
      before: constraintNamingRuleSnapshot(beforeRules),
      after: {
        rules: constraintNamingRuleSnapshot(nextRuleList),
        renamedConstraints: renamePlan.length,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath(`/projects/${parsed.data.projectId}/edit`);

  return {
    ok: true,
    message: `제약조건 기본 설정과 기존 제약조건 ${renamePlan.length}개를 반영했습니다.`,
    rules: nextRuleList,
    renamedConstraints: renamePlan.length,
  };
}

export async function deleteProjectAction(formData: FormData) {
  const parsed = deleteProjectSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", "삭제 확인값을 입력하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectOwner(parsed.data.projectId, user.id);

  if (parsed.data.confirmName !== parsed.data.projectName) {
    fail(`/projects/${parsed.data.projectId}`, "프로젝트명을 정확히 입력해야 삭제할 수 있습니다.");
  }

  // 소프트 삭제 시 공유 링크도 함께 비활성화해 외부 읽기 전용 접근을 즉시 차단한다.
  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: {
        id: parsed.data.projectId,
      },
      data: {
        deletedAt: new Date(),
        deletedById: user.id,
        isShareEnabled: false,
      },
    });

    await tx.projectChangeLog.create({
      data: {
        actionType: ProjectChangeActionType.DELETE,
        actorId: user.id,
        projectId: parsed.data.projectId,
        summary: `프로젝트 '${parsed.data.projectName}'을(를) 휴지통으로 이동했습니다.`,
        targetId: parsed.data.projectId,
        targetName: parsed.data.projectName,
        targetType: ProjectChangeTargetType.PROJECT,
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  redirect("/");
}

export async function restoreProjectAction(projectId: string) {
  const normalizedProjectId = projectId.trim();
  if (!normalizedProjectId) {
    return { message: "복구할 프로젝트 식별자가 필요합니다.", ok: false as const };
  }

  const user = await requireUser("/dashboard");

  try {
    const membership = await requireDeletedProjectOwner(normalizedProjectId, user.id);

    await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: {
          id: normalizedProjectId,
        },
        data: {
          deletedAt: null,
          deletedById: null,
        },
      });

      await tx.projectChangeLog.create({
        data: {
          actionType: ProjectChangeActionType.UPDATE,
          actorId: user.id,
          projectId: normalizedProjectId,
          summary: `휴지통에서 프로젝트 '${membership.project.name}'을(를) 복구했습니다.`,
          targetId: normalizedProjectId,
          targetName: membership.project.name,
          targetType: ProjectChangeTargetType.PROJECT,
        },
      });
    });

    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/projects");
    return {
      message: `'${membership.project.name}' 프로젝트를 복구했습니다.`,
      ok: true as const,
    };
  } catch (error) {
    return {
      message: error instanceof Error ? error.message : "프로젝트를 복구하지 못했습니다.",
      ok: false as const,
    };
  }
}

export async function permanentlyDeleteProjectAction(projectId: string, confirmName: string) {
  const normalizedProjectId = projectId.trim();
  if (!normalizedProjectId) {
    return { message: "영구 삭제할 프로젝트 식별자가 필요합니다.", ok: false as const };
  }

  const user = await requireUser("/dashboard");

  try {
    const membership = await requireDeletedProjectOwner(normalizedProjectId, user.id);

    if (confirmName.trim() !== membership.project.name) {
      return {
        message: "프로젝트명을 정확히 입력해야 영구 삭제할 수 있습니다.",
        ok: false as const,
      };
    }

    await prisma.project.delete({
      where: {
        id: normalizedProjectId,
      },
    });

    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/projects");
    return {
      message: `'${membership.project.name}' 프로젝트를 영구 삭제했습니다.`,
      ok: true as const,
    };
  } catch (error) {
    return {
      message: error instanceof Error ? error.message : "프로젝트를 영구 삭제하지 못했습니다.",
      ok: false as const,
    };
  }
}

export async function createFolderAction(formData: FormData) {
  const parsed = folderSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);

  const duplicated = await prisma.erdFolder.findFirst({
    where: {
      projectId: parsed.data.projectId,
      nameKey: normalizeNameKey(parsed.data.name),
    },
  });

  if (duplicated) {
    fail(`/projects/${parsed.data.projectId}`, "같은 프로젝트에 이미 사용 중인 업무 폴더명입니다.");
  }

  const folder = await prisma.$transaction(async (tx) => {
    const createdFolder = await tx.erdFolder.create({
      data: {
        projectId: parsed.data.projectId,
        name: parsed.data.name,
        nameKey: normalizeNameKey(parsed.data.name),
        description: parsed.data.description,
        createdById: user.id,
        updatedById: user.id,
      },
    });

    const createdDiagram = await tx.diagram.create({
      data: {
        projectId: parsed.data.projectId,
        folderId: createdFolder.id,
        name: parsed.data.name,
        description: parsed.data.description,
        createdById: user.id,
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.FOLDER,
      targetId: createdFolder.id,
      targetName: createdFolder.name,
      actionType: ProjectChangeActionType.CREATE,
      summary: getHistorySummary({ targetName: createdFolder.name, targetKind: "업무 폴더", action: "생성" }),
      after: {
        name: createdFolder.name,
        description: createdFolder.description,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.DIAGRAM,
      targetId: createdDiagram.id,
      targetName: createdDiagram.name,
      actionType: ProjectChangeActionType.CREATE,
      summary: getHistorySummary({ targetName: createdDiagram.name, targetKind: "ERD 문서", action: "생성" }),
      after: {
        name: createdDiagram.name,
        description: createdDiagram.description,
      },
    });

    return toCreatedProjectFolderShell({
      folder: createdFolder,
      diagram: createdDiagram,
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  return folder;
}

export async function updateFolderAction(formData: FormData) {
  const parsed = updateFolderSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "FOLDER_UPDATE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const duplicated = await prisma.erdFolder.findFirst({
    where: {
      projectId: parsed.data.projectId,
      id: {
        not: parsed.data.folderId,
      },
      nameKey: normalizeNameKey(parsed.data.name),
    },
  });

  if (duplicated) {
    fail(`/projects/${parsed.data.projectId}`, "같은 프로젝트에 이미 사용 중인 업무 폴더명입니다.");
  }

  const folder = await prisma.erdFolder.findUnique({
    where: {
      id: parsed.data.folderId,
    },
  });

  if (!folder || folder.projectId !== parsed.data.projectId) {
    fail(`/projects/${parsed.data.projectId}`, "업무 폴더를 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    const updatedFolder = await tx.erdFolder.update({
      where: {
        id: parsed.data.folderId,
      },
      data: {
        name: parsed.data.name,
        nameKey: normalizeNameKey(parsed.data.name),
        description: parsed.data.description,
        updatedById: user.id,
      },
    });

    await tx.diagram.updateMany({
      where: {
        folderId: parsed.data.folderId,
        projectId: parsed.data.projectId,
      },
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        updatedById: user.id,
      },
    });

    const beforeSnapshot = {
      name: folder.name,
      description: folder.description,
    };
    const afterSnapshot = {
      name: updatedFolder.name,
      description: updatedFolder.description,
    };

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.FOLDER,
      targetId: parsed.data.folderId,
      targetName: updatedFolder.name,
      actionType: ProjectChangeActionType.UPDATE,
      summary: getHistorySummary({
        targetName: updatedFolder.name,
        targetKind: "업무 폴더",
        action: "수정",
        before: beforeSnapshot,
        after: afterSnapshot,
      }),
      before: beforeSnapshot,
      after: afterSnapshot,
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  redirect(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`);
}

export async function deleteFolderAction(formData: FormData) {
  const parsed = deleteFolderSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", "삭제 확인 체크가 필요합니다.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "FOLDER_DELETE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const folder = await prisma.erdFolder.findUnique({
    where: {
      id: parsed.data.folderId,
    },
    include: {
      _count: {
        select: {
          diagrams: true,
        },
      },
    },
  });

  if (!folder || folder.projectId !== parsed.data.projectId) {
    fail(`/projects/${parsed.data.projectId}`, "업무 폴더를 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.erdFolder.delete({
      where: {
        id: parsed.data.folderId,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.FOLDER,
      targetId: parsed.data.folderId,
      targetName: folder.name,
      actionType: ProjectChangeActionType.DELETE,
      summary: getHistorySummary({ targetName: folder.name, targetKind: "업무 폴더", action: "삭제" }),
      before: {
        name: folder.name,
        description: folder.description,
        diagrams: folder._count.diagrams,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  redirect(`/projects/${parsed.data.projectId}`);
}

export async function createTableAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const parsed = tableSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    failAction(isPanelMode, "/", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode,
    operation: "TABLE_CREATE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const diagram = await ensureFolderDiagram(parsed.data.projectId, parsed.data.folderId, user.id);
  if (!diagram) {
    fail(`/projects/${parsed.data.projectId}`, "업무 폴더를 찾을 수 없습니다.");
  }

  if (await isTableNameDuplicated(diagram.id, parsed.data.name)) {
    fail(
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
      "같은 ERD에 이미 사용 중인 테이블명입니다.",
    );
  }

  const tableCount = await prisma.tableNode.count({
    where: {
      diagramId: diagram.id,
    },
  });
  const row = Math.floor(tableCount / 3);
  const column = tableCount % 3;

  const table = await prisma.$transaction(async (tx) => {
    const createdTable = await tx.tableNode.create({
      data: {
        projectId: parsed.data.projectId,
        diagramId: diagram.id,
        name: parsed.data.name,
        displayName: parsed.data.displayName,
        secondaryName: parsed.data.secondaryName,
        description: parsed.data.description,
        positionX: 72 + column * 300,
        positionY: 72 + row * 220,
      },
    });

    await tx.diagram.update({
      where: {
        id: diagram.id,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: createdTable.id,
      targetName: getTableHistoryName(createdTable),
      actionType: ProjectChangeActionType.CREATE,
      summary: getHistorySummary({ targetName: getTableHistoryName(createdTable), targetKind: "테이블", action: "생성" }),
      after: tableSnapshot(createdTable),
    });

    return createdTable;
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  if (isPanelMode) {
    return {
      createdTableId: table.id,
    };
  }

  redirect(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${table.id}`);
}

export async function duplicateTableAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const parsed = duplicateTableSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    failAction(isPanelMode, "/", parsed.error.issues[0]?.message ?? "복사할 테이블을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode,
    operation: "TABLE_DUPLICATE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const sourceTable = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    include: {
      columns: {
        orderBy: {
          sortOrder: "asc",
        },
      },
    },
  });

  if (!sourceTable) {
    failAction(isPanelMode, `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`, "복사할 테이블을 찾을 수 없습니다.");
  }

  const existingTables = await prisma.tableNode.findMany({
    where: {
      diagramId: parsed.data.diagramId,
    },
    select: {
      name: true,
    },
  });
  const existingNames = new Set(existingTables.map((table) => table.name));
  const copiedTableName = getNextDuplicatedTableName(sourceTable.name, existingNames);
  const table = await prisma.$transaction(async (tx) => {
    const createdTable = await tx.tableNode.create({
      data: {
        projectId: parsed.data.projectId,
        diagramId: parsed.data.diagramId,
        name: copiedTableName,
        displayName: sourceTable.displayName,
        secondaryName: sourceTable.secondaryName,
        description: sourceTable.description,
        positionX: sourceTable.positionX + 32,
        positionY: sourceTable.positionY + 32,
        width: sourceTable.width,
        height: sourceTable.height,
      },
    });

    const copiedColumns = sourceTable.columns.map((column) => ({
      projectId: parsed.data.projectId,
      tableId: createdTable.id,
      name: column.name,
      displayName: column.displayName,
      type: column.type,
      length: column.length,
      precision: column.precision,
      scale: column.scale,
      notNull: column.notNull,
      defaultValue: column.defaultValue,
      description: column.description,
      isPrimaryKey: column.isPrimaryKey,
      isUnique: column.isUnique,
      isIndexed: column.isIndexed,
      sortOrder: column.sortOrder,
    }));

    if (copiedColumns.length > 0) {
      await tx.columnDefinition.createMany({
        data: copiedColumns,
      });
    }

    const duplicatedTable = await tx.tableNode.findUniqueOrThrow({
      where: {
        id: createdTable.id,
      },
      include: {
        columns: {
          orderBy: {
            sortOrder: "asc",
          },
        },
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: createdTable.id,
      targetName: getTableHistoryName(createdTable),
      actionType: ProjectChangeActionType.CREATE,
      summary: getHistorySummary({ targetName: getTableHistoryName(createdTable), targetKind: "테이블", action: "복사" }),
      after: {
        ...tableSnapshot(createdTable),
        copiedFromTableId: sourceTable.id,
        copiedColumns: sourceTable.columns.length,
      },
    });

    return duplicatedTable;
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  if (isPanelMode) {
    return {
      duplicatedTableId: table.id,
      duplicatedTable: toDuplicatedTableResult(table),
    };
  }
  redirect(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${table.id}`);
}

export async function updateTableAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const parsed = updateTableSchema.safeParse(readForm(formData));
  const returnTo = parsed.success
    ? normalizeCallbackUrl(parsed.data.returnTo) ||
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : "/";

  if (!parsed.success) {
    failAction(isPanelMode, returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "TABLE_DETAIL_SAVE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      secondaryName: true,
      description: true,
    },
  });

  if (!table) {
    failAction(isPanelMode, returnTo, "테이블을 찾을 수 없습니다.");
  }

  if (await isTableNameDuplicated(parsed.data.diagramId, parsed.data.name, parsed.data.tableId)) {
    failAction(isPanelMode, returnTo, "같은 ERD에 이미 사용 중인 테이블명입니다.");
  }

  await prisma.$transaction(async (tx) => {
    const updatedTable = await tx.tableNode.update({
      where: {
        id: parsed.data.tableId,
      },
      data: {
        name: parsed.data.name,
        displayName: parsed.data.displayName,
        secondaryName: parsed.data.secondaryName,
        description: parsed.data.description,
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const beforeSnapshot = tableSnapshot(table);
    const afterSnapshot = tableSnapshot(updatedTable);

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: parsed.data.tableId,
      targetName: getTableHistoryName(updatedTable),
      actionType: ProjectChangeActionType.UPDATE,
      summary: getHistorySummary({
        targetName: getTableHistoryName(updatedTable),
        targetKind: "테이블",
        action: "수정",
        before: beforeSnapshot,
        after: afterSnapshot,
      }),
      before: beforeSnapshot,
      after: afterSnapshot,
    });
  }).catch(async (error) => {
    await recordProjectSaveActionError({
      actorId: user.id,
      diagramId: parsed.data.diagramId,
      error,
      folderId: parsed.data.folderId,
      operation: "TABLE_DETAIL_SAVE",
      projectId: parsed.data.projectId,
      targetId: parsed.data.tableId,
      targetType: "TABLE",
    });
    throw error;
  });

  revalidateTableManagementPaths(parsed.data.projectId, returnTo);
}

export async function updateTablePositionAction(formData: FormData) {
  const parsed = updateTablePositionSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "TABLE_POSITION_SAVE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      positionX: true,
      positionY: true,
      width: true,
      height: true,
    },
  });

  if (!table) {
    fail(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`, "위치를 저장할 테이블을 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    const updatedTable = await tx.tableNode.update({
      where: {
        id: parsed.data.tableId,
      },
      data: {
        ...(parsed.data.positionX !== undefined ? { positionX: parsed.data.positionX } : {}),
        ...(parsed.data.positionY !== undefined ? { positionY: parsed.data.positionY } : {}),
        ...(parsed.data.width !== undefined ? { width: parsed.data.width } : {}),
        ...(parsed.data.height !== undefined ? { height: parsed.data.height } : {}),
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const actionType = getTablePlacementChangeActionType(parsed.data);

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: parsed.data.tableId,
      targetName: getTableHistoryName(updatedTable),
      actionType,
      summary: getTablePlacementChangeSummary({
        tableCount: 1,
        tableName: getTableHistoryName(updatedTable),
        type: actionType,
      }),
      before: {
        ...(parsed.data.positionX !== undefined ? { positionX: table.positionX } : {}),
        ...(parsed.data.positionY !== undefined ? { positionY: table.positionY } : {}),
        ...(parsed.data.width !== undefined ? { width: table.width } : {}),
        ...(parsed.data.height !== undefined ? { height: table.height } : {}),
      },
      after: {
        ...(parsed.data.positionX !== undefined ? { positionX: updatedTable.positionX } : {}),
        ...(parsed.data.positionY !== undefined ? { positionY: updatedTable.positionY } : {}),
        ...(parsed.data.width !== undefined ? { width: updatedTable.width } : {}),
        ...(parsed.data.height !== undefined ? { height: updatedTable.height } : {}),
      },
    });
  }).catch(async (error) => {
    await recordProjectSaveActionError({
      actorId: user.id,
      diagramId: parsed.data.diagramId,
      error,
      folderId: parsed.data.folderId,
      operation: "TABLE_POSITION_SAVE",
      projectId: parsed.data.projectId,
      targetId: parsed.data.diagramId,
      targetType: "DIAGRAM",
    });
    throw error;
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
}

export async function updateTablePositionsAction(formData: FormData) {
  const rawTables = formData.get("tables");
  let tables: unknown = rawTables;

  if (typeof rawTables === "string") {
    try {
      tables = JSON.parse(rawTables);
    } catch {
      tables = null;
    }
  }

  const parsed = updateTablePositionsSchema.safeParse({
    ...readForm(formData),
    tables,
  });

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "TABLE_POSITION_SAVE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });
  const tableIds = parsed.data.tables.map((table) => table.tableId);
  const existingTables = await prisma.tableNode.findMany({
    where: {
      id: {
        in: tableIds,
      },
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      positionX: true,
      positionY: true,
      width: true,
      height: true,
    },
  });

  if (existingTables.length !== tableIds.length) {
    await recordProjectSaveDiagnosticFailure({
      actorId: user.id,
      diagramId: parsed.data.diagramId,
      errorCode: "TABLE_POSITION_TARGET_NOT_FOUND",
      folderId: parsed.data.folderId,
      message: "위치를 저장할 테이블을 찾을 수 없습니다.",
      operation: "TABLE_POSITION_SAVE",
      projectId: parsed.data.projectId,
      targetId: parsed.data.diagramId,
      targetType: "DIAGRAM",
    });
    fail(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`, "위치를 저장할 테이블을 찾을 수 없습니다.");
  }

  const previousTableMap = new Map(existingTables.map((table) => [table.id, table]));

  await prisma.$transaction(async (tx) => {
    await Promise.all(
      parsed.data.tables.map((table) =>
        tx.tableNode.update({
          where: {
            id: table.tableId,
          },
          data: {
            positionX: Math.max(24, Math.round(table.positionX)),
            positionY: Math.max(24, Math.round(table.positionY)),
            ...(table.width !== undefined ? { width: Math.round(table.width) } : {}),
            ...(table.height !== undefined ? { height: Math.round(table.height) } : {}),
          },
        }),
      ),
    );

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const actionType = parsed.data.tables.some((table) => table.width !== undefined || table.height !== undefined)
      ? ProjectChangeActionType.RESIZE
      : ProjectChangeActionType.MOVE;
    const singleTable = parsed.data.tables.length === 1 ? previousTableMap.get(parsed.data.tables[0].tableId) : null;

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.DIAGRAM,
      targetId: parsed.data.diagramId,
      targetName: `${parsed.data.tables.length}개 테이블 배치`,
      actionType,
      summary: getTablePlacementChangeSummary({
        tableCount: parsed.data.tables.length,
        tableName: singleTable ? getTableHistoryName(singleTable) : undefined,
        type: actionType,
      }),
      before: {
        tables: existingTables.map((table) => ({
          name: getTableHistoryName(table),
          positionX: table.positionX,
          positionY: table.positionY,
          width: table.width,
          height: table.height,
        })),
      },
      after: {
        tables: parsed.data.tables.map((table) => {
          const previousTable = previousTableMap.get(table.tableId);

          return {
            name: previousTable ? getTableHistoryName(previousTable) : table.tableId,
            positionX: Math.max(24, Math.round(table.positionX)),
            positionY: Math.max(24, Math.round(table.positionY)),
            ...(table.width !== undefined ? { width: Math.round(table.width) } : {}),
            ...(table.height !== undefined ? { height: Math.round(table.height) } : {}),
          };
        }),
      },
    });
  }).catch(async (error) => {
    await recordProjectSaveActionError({
      actorId: user.id,
      diagramId: parsed.data.diagramId,
      error,
      folderId: parsed.data.folderId,
      operation: "TABLE_POSITION_SAVE",
      projectId: parsed.data.projectId,
      targetId: parsed.data.diagramId,
      targetType: "DIAGRAM",
    });
    throw error;
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
}

export async function createTextNoteAction(formData: FormData) {
  const parsed = createTextNoteSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "텍스트 오브젝트 입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "TEXT_NOTE_CREATE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const diagram = await prisma.diagram.findFirst({
    where: {
      id: parsed.data.diagramId,
      projectId: parsed.data.projectId,
      folderId: parsed.data.folderId,
    },
    select: {
      id: true,
    },
  });

  if (!diagram) {
    fail(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`, "텍스트를 추가할 ERD를 찾을 수 없습니다.");
  }

  const textNote = await prisma.$transaction(async (tx) => {
    const createdTextNote = await tx.diagramTextNote.create({
      data: {
        projectId: parsed.data.projectId,
        diagramId: parsed.data.diagramId,
        content: parsed.data.content,
        positionX: Math.max(24, Math.round(parsed.data.positionX)),
        positionY: Math.max(24, Math.round(parsed.data.positionY)),
        width: Math.round(parsed.data.width),
        height: Math.round(parsed.data.height),
        fontSize: parsed.data.fontSize,
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.DIAGRAM,
      targetId: parsed.data.diagramId,
      targetName: "ERD 텍스트",
      actionType: ProjectChangeActionType.CREATE,
      summary: "캔버스 텍스트 오브젝트 추가",
      after: {
        textNoteId: createdTextNote.id,
        content: createdTextNote.content,
        fontSize: createdTextNote.fontSize,
        positionX: createdTextNote.positionX,
        positionY: createdTextNote.positionY,
      },
    });

    return createdTextNote;
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  return {
    textNoteId: textNote.id,
  };
}

export async function updateTextNoteAction(formData: FormData) {
  const parsed = updateTextNoteSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "텍스트 오브젝트 입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "TEXT_NOTE_SAVE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const textNote = await prisma.diagramTextNote.findFirst({
    where: {
      id: parsed.data.textNoteId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
  });

  if (!textNote) {
    fail(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`, "수정할 텍스트를 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    const updatedTextNote = await tx.diagramTextNote.update({
      where: {
        id: parsed.data.textNoteId,
      },
      data: {
        ...(parsed.data.content !== undefined ? { content: parsed.data.content } : {}),
        ...(parsed.data.positionX !== undefined ? { positionX: Math.max(24, Math.round(parsed.data.positionX)) } : {}),
        ...(parsed.data.positionY !== undefined ? { positionY: Math.max(24, Math.round(parsed.data.positionY)) } : {}),
        ...(parsed.data.width !== undefined ? { width: Math.round(parsed.data.width) } : {}),
        ...(parsed.data.height !== undefined ? { height: Math.round(parsed.data.height) } : {}),
        ...(parsed.data.fontSize !== undefined ? { fontSize: parsed.data.fontSize } : {}),
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.DIAGRAM,
      targetId: parsed.data.diagramId,
      targetName: "ERD 텍스트",
      actionType: ProjectChangeActionType.UPDATE,
      summary: "캔버스 텍스트 오브젝트 수정",
      before: {
        content: textNote.content,
        fontSize: textNote.fontSize,
        positionX: textNote.positionX,
        positionY: textNote.positionY,
      },
      after: {
        content: updatedTextNote.content,
        fontSize: updatedTextNote.fontSize,
        positionX: updatedTextNote.positionX,
        positionY: updatedTextNote.positionY,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  return {
    textNoteId: parsed.data.textNoteId,
  };
}

export async function deleteTextNoteAction(formData: FormData) {
  const parsed = deleteTextNoteSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "삭제할 텍스트 오브젝트를 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "TEXT_NOTE_DELETE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const textNote = await prisma.diagramTextNote.findFirst({
    where: {
      id: parsed.data.textNoteId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
  });

  if (!textNote) {
    fail(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`, "삭제할 텍스트를 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.diagramTextNote.delete({
      where: {
        id: parsed.data.textNoteId,
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.DIAGRAM,
      targetId: parsed.data.diagramId,
      targetName: "ERD 텍스트",
      actionType: ProjectChangeActionType.DELETE,
      summary: "캔버스 텍스트 오브젝트 삭제",
      before: {
        textNoteId: textNote.id,
        content: textNote.content,
        fontSize: textNote.fontSize,
        positionX: textNote.positionX,
        positionY: textNote.positionY,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  return {
    deletedTextNoteId: parsed.data.textNoteId,
  };
}

export async function arrangeDiagramAction(formData: FormData) {
  const parsed = arrangeDiagramSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    fail("/", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "DIAGRAM_ARRANGE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const tables = await prisma.tableNode.findMany({
    where: {
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    orderBy: [
      {
        name: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
    select: {
      id: true,
      name: true,
    },
  });

  await prisma.$transaction(async (tx) => {
    await Promise.all(
      tables.map((table, index) =>
        tx.tableNode.update({
          where: {
            id: table.id,
          },
          data: {
            positionX: 72 + (index % 3) * 320,
            positionY: 72 + Math.floor(index / 3) * 240,
          },
        }),
      ),
    );

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.DIAGRAM,
      targetId: parsed.data.diagramId,
      targetName: "ERD 캔버스",
      actionType: ProjectChangeActionType.REORDER,
      summary: `${tables.length}개 테이블 자동 정렬`,
      after: {
        tables: tables.map((table) => table.name),
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  redirect(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`);
}

export async function deleteTableAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const parsed = deleteTableSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    failAction(isPanelMode, "/", "삭제 확인 체크가 필요합니다.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode,
    operation: "TABLE_DELETE",
    projectId: parsed.data.projectId,
    returnTo: `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      description: true,
    },
  });

  if (!table) {
    failAction(isPanelMode, `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`, "삭제할 테이블을 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.tableNode.delete({
      where: {
        id: parsed.data.tableId,
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: parsed.data.tableId,
      targetName: getTableHistoryName(table),
      actionType: ProjectChangeActionType.DELETE,
      summary: getHistorySummary({ targetName: getTableHistoryName(table), targetKind: "테이블", action: "삭제" }),
      before: {
        name: table.name,
        displayName: table.displayName,
        description: table.description,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  if (isPanelMode) {
    return {
      deletedTableId: parsed.data.tableId,
    };
  }
  redirect(`/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`);
}

export async function createColumnAction(formData: FormData) {
  const parsed = columnSchema.safeParse(readForm(formData));
  const returnTo = parsed.success
    ? normalizeCallbackUrl(parsed.data.returnTo) ||
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : "/";

  if (!parsed.success) {
    fail(returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "COLUMN_CREATE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
    },
  });

  if (!table) {
    fail(returnTo, "컬럼을 추가할 테이블을 찾을 수 없습니다.");
  }

  await assertColumnTypeAllowedForProject(parsed.data.projectId, parsed.data.type, returnTo);

  if (await isColumnNameDuplicated(parsed.data.tableId, parsed.data.name)) {
    fail(returnTo, "같은 테이블에 이미 사용 중인 컬럼명입니다.");
  }

  const lastColumn = await prisma.columnDefinition.findFirst({
    where: {
      tableId: parsed.data.tableId,
    },
    orderBy: {
      sortOrder: "desc",
    },
    select: {
      sortOrder: true,
    },
  });
  const typeMetrics = resolveColumnTypeMetrics(parsed.data.type, parsed.data.length, parsed.data.scale);

  await prisma.$transaction(async (tx) => {
    const createdColumn = await tx.columnDefinition.create({
      data: {
        projectId: parsed.data.projectId,
        tableId: parsed.data.tableId,
        name: parsed.data.name,
        displayName: parsed.data.displayName,
        type: parsed.data.type,
        length: typeMetrics.length,
        precision: typeMetrics.precision,
        scale: typeMetrics.scale,
        notNull: parsed.data.notNull,
        defaultValue: parsed.data.defaultValue,
        description: parsed.data.description,
        isPrimaryKey: parsed.data.isPrimaryKey,
        sortOrder: (lastColumn?.sortOrder ?? 0) + 1,
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: createdColumn.id,
      targetName: getColumnHistoryName(table, createdColumn.name),
      actionType: ProjectChangeActionType.CREATE,
      summary: getHistorySummary({ targetName: getColumnHistoryName(table, createdColumn.name), targetKind: "컬럼", action: "생성" }),
      after: columnSnapshot(createdColumn),
    });
  });

  revalidateTableManagementPaths(parsed.data.projectId, returnTo);
  redirect(returnTo);
}

export async function createColumnsAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const parsed = bulkColumnSchema.safeParse(readForm(formData));
  const returnTo = parsed.success
    ? normalizeCallbackUrl(parsed.data.returnTo) ||
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : "/";

  if (!parsed.success) {
    fail(returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const rowIds = formData
    .getAll("rowId")
    .map((rowId) => String(rowId).trim())
    .filter(Boolean);

  if (rowIds.length === 0) {
    failAction(isPanelMode, returnTo, "추가할 컬럼을 입력하세요.");
  }

  const columnRows = rowIds.map((rowId) => {
    const name = String(formData.get(`name:${rowId}`) ?? "").trim();
    const type = String(formData.get(`type:${rowId}`) ?? "").trim();
    const displayName = String(formData.get(`displayName:${rowId}`) ?? "").trim();
    const length = String(formData.get(`length:${rowId}`) ?? "").trim();
    const scale = String(formData.get(`scale:${rowId}`) ?? "").trim();
    const defaultValue = String(formData.get(`defaultValue:${rowId}`) ?? "").trim();
    const description = String(formData.get(`description:${rowId}`) ?? "").trim();
    const insertAfterColumnId = String(formData.get(`insertAfterColumnId:${rowId}`) ?? "").trim();
    const insertBeforeColumnId = String(formData.get(`insertBeforeColumnId:${rowId}`) ?? "").trim();

    return {
      defaultValue: defaultValue.length > 0 ? defaultValue : null,
      description: description.length > 0 ? description : null,
      displayName: displayName.length > 0 ? displayName : null,
      insertAfterColumnId,
      insertBeforeColumnId,
      isPrimaryKey: formData.get(`isPrimaryKey:${rowId}`) === "on",
      length: length.length > 0 ? Number(length) : null,
      name,
      notNull: formData.get(`notNull:${rowId}`) === "on",
      scale: scale.length > 0 ? Number(scale) : null,
      type,
    };
  });

  const columns = columnRows.filter(
    (column) =>
      column.name ||
      column.displayName ||
      column.length !== null ||
      column.scale !== null ||
      column.defaultValue ||
      column.description ||
      column.isPrimaryKey,
  );

  if (columns.length === 0) {
    failAction(isPanelMode, returnTo, "추가할 컬럼을 입력하세요.");
  }

  const invalidColumn = columns.find((column) => !column.name || !column.type);
  if (invalidColumn) {
    failAction(isPanelMode, returnTo, "컬럼명과 타입을 입력하세요.");
  }

  const invalidColumnMetric = columns.find(
    (column) =>
      (column.length !== null && (!Number.isInteger(column.length) || column.length < 0)) ||
      (column.scale !== null && (!Number.isInteger(column.scale) || column.scale < 0)),
  );
  if (invalidColumnMetric) {
    failAction(isPanelMode, returnTo, "길이와 소수점은 0 이상의 정수로 입력하세요.");
  }

  for (const column of columns) {
    await assertColumnTypeAllowedForProject(parsed.data.projectId, column.type, returnTo);
  }

  const duplicatedInputName = columns.find((column, index) =>
    columns.some((targetColumn, targetIndex) => targetIndex !== index && normalizeNameKey(targetColumn.name) === normalizeNameKey(column.name)),
  );

  if (duplicatedInputName) {
    failAction(isPanelMode, returnTo, "추가할 컬럼명에 중복이 있습니다.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "COLUMN_CREATE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
    },
  });

  if (!table) {
    failAction(isPanelMode, returnTo, "컬럼을 추가할 테이블을 찾을 수 없습니다.");
  }

  for (const column of columns) {
    if (await isColumnNameDuplicated(parsed.data.tableId, column.name)) {
      failAction(isPanelMode, returnTo, "같은 테이블에 이미 사용 중인 컬럼명입니다.");
    }
  }

  const existingColumns = await prisma.columnDefinition.findMany({
    where: {
      tableId: parsed.data.tableId,
    },
    orderBy: [
      {
        sortOrder: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
    select: {
      id: true,
      name: true,
    },
  });
  const existingColumnIds = new Set(existingColumns.map((column) => column.id));
  if (columns.some((column) => column.insertAfterColumnId && !existingColumnIds.has(column.insertAfterColumnId))) {
    failAction(isPanelMode, returnTo, "신규 컬럼을 추가할 위치를 찾을 수 없습니다.");
  }
  if (columns.some((column) => column.insertBeforeColumnId && !existingColumnIds.has(column.insertBeforeColumnId))) {
    failAction(isPanelMode, returnTo, "신규 컬럼을 추가할 위치를 찾을 수 없습니다.");
  }

  const createdColumnResults = await prisma.$transaction(async (tx) => {
    const createdColumns: Array<{
      defaultValue: string;
      description: string;
      displayName: string;
      id: string;
      insertAfterColumnId: string;
      insertBeforeColumnId: string;
      isPrimaryKey: boolean;
      key: string;
      length: string;
      name: string;
      notNull: string;
      notNullValue: boolean;
      scale: string;
      sortOrder: number;
      type: string;
    }> = [];

    for (const [index, column] of columns.entries()) {
      const typeMetrics = resolveColumnTypeMetrics(column.type, column.length, column.scale);
      const createdColumn = await tx.columnDefinition.create({
        data: {
          projectId: parsed.data.projectId,
          tableId: parsed.data.tableId,
          name: column.name,
          displayName: column.displayName,
          type: column.type,
          length: typeMetrics.length,
          precision: typeMetrics.precision,
          scale: typeMetrics.scale,
          notNull: column.notNull || column.isPrimaryKey,
          defaultValue: column.defaultValue,
          description: column.description,
          isPrimaryKey: column.isPrimaryKey,
          sortOrder: existingColumns.length + index + 1,
        },
        select: {
          id: true,
        },
      });

      createdColumns.push({
        defaultValue: column.defaultValue ?? "",
        description: column.description ?? "",
        displayName: column.displayName ?? "",
        id: createdColumn.id,
        insertAfterColumnId: column.insertAfterColumnId,
        insertBeforeColumnId: column.insertBeforeColumnId,
        isPrimaryKey: column.isPrimaryKey,
        key: column.isPrimaryKey ? "PK" : "-",
        length: typeMetrics.length === null ? "" : String(typeMetrics.length),
        name: column.name,
        notNull: column.notNull || column.isPrimaryKey ? "NOT NULL" : "NULL",
        notNullValue: column.notNull || column.isPrimaryKey,
        scale: typeMetrics.scale === null ? "" : String(typeMetrics.scale),
        sortOrder: existingColumns.length + index + 1,
        type: column.type,
      });

      await createProjectChangeLog(tx, {
        projectId: parsed.data.projectId,
        actorId: user.id,
        targetType: ProjectChangeTargetType.COLUMN,
        targetId: createdColumn.id,
        targetName: getColumnHistoryName(table, column.name),
        actionType: ProjectChangeActionType.CREATE,
        summary: getHistorySummary({ targetName: getColumnHistoryName(table, column.name), targetKind: "컬럼", action: "생성" }),
        after: columnSnapshot({
          ...column,
          length: typeMetrics.length,
          precision: typeMetrics.precision,
          scale: typeMetrics.scale,
          sortOrder: existingColumns.length + index + 1,
        }),
      });
    }

    const createdColumnGroups = new Map<string, string[]>();
    const createdColumnBeforeGroups = new Map<string, string[]>();
    for (const createdColumn of createdColumns) {
      if (createdColumn.insertBeforeColumnId) {
        const group = createdColumnBeforeGroups.get(createdColumn.insertBeforeColumnId) ?? [];
        group.push(createdColumn.id);
        createdColumnBeforeGroups.set(createdColumn.insertBeforeColumnId, group);
      } else {
        const group = createdColumnGroups.get(createdColumn.insertAfterColumnId) ?? [];
        group.push(createdColumn.id);
        createdColumnGroups.set(createdColumn.insertAfterColumnId, group);
      }
    }

    const orderedColumnIds = existingColumns.flatMap((column) => [
      ...(createdColumnBeforeGroups.get(column.id) ?? []),
      column.id,
      ...(createdColumnGroups.get(column.id) ?? []),
    ]);
    orderedColumnIds.push(...(createdColumnGroups.get("") ?? []));
    const columnNameById = new Map([
      ...existingColumns.map((column) => [column.id, column.name] as const),
      ...createdColumns.map((column) => [column.id, column.name] as const),
    ]);
    const orderedColumnNames = orderedColumnIds.map((columnId) => columnNameById.get(columnId) ?? columnId);

    await Promise.all(
      orderedColumnIds.map((columnId, index) =>
        tx.columnDefinition.update({
          where: {
            id: columnId,
          },
          data: {
            sortOrder: index + 1,
          },
        }),
      ),
    );

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: parsed.data.tableId,
      targetName: `${getTableHistoryName(table)} 컬럼 순서`,
      actionType: ProjectChangeActionType.REORDER,
      summary: getHistorySummary({ targetName: getTableHistoryName(table), targetKind: "테이블 컬럼", action: `${columns.length}개 정렬 변경` }),
      before: {
        columns: existingColumns.map((column) => column.name),
      },
      after: {
        columns: orderedColumnNames,
      },
    });

    const createdPrimaryKeyColumnIds = createdColumns.filter((column) => column.isPrimaryKey).map((column) => column.id);
    const syncedConstraints = await syncPrimaryKeyConstraintFromColumnKeys(tx, {
      actorId: user.id,
      isPanelMode,
      nextPrimaryKeyColumnIds: createdPrimaryKeyColumnIds,
      projectId: parsed.data.projectId,
      removePrimaryKeyColumnIds: [],
      returnTo,
      table,
      tableId: parsed.data.tableId,
    });

    return {
      constraints: syncedConstraints,
      createdColumns: createdColumns.map((column) => ({
        ...column,
        sortOrder: orderedColumnIds.indexOf(column.id) + 1,
      })),
    };
  });

  revalidateTableManagementPaths(parsed.data.projectId, returnTo);
  return createdColumnResults;
}

export async function reorderColumnAction(formData: FormData) {
  const parsed = reorderColumnSchema.safeParse(readForm(formData));
  const returnTo = parsed.success
    ? normalizeCallbackUrl(parsed.data.returnTo) ||
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : "/";

  if (!parsed.success) {
    fail(returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "COLUMN_REORDER",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const columns = await prisma.columnDefinition.findMany({
    where: {
      projectId: parsed.data.projectId,
      tableId: parsed.data.tableId,
      table: {
        diagramId: parsed.data.diagramId,
        diagram: {
          folderId: parsed.data.folderId,
        },
      },
    },
    orderBy: [
      {
        sortOrder: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
    select: {
      id: true,
      name: true,
      sortOrder: true,
      table: {
        select: {
          name: true,
          displayName: true,
        },
      },
    },
  });

  const columnIndex = columns.findIndex((column) => column.id === parsed.data.columnId);
  const targetIndex = parsed.data.direction === "up" ? columnIndex - 1 : columnIndex + 1;

  if (columnIndex < 0) {
    fail(returnTo, "순서를 변경할 컬럼을 찾을 수 없습니다.");
  }

  if (targetIndex < 0 || targetIndex >= columns.length) {
    redirect(returnTo);
  }

  const currentColumn = columns[columnIndex];
  const targetColumn = columns[targetIndex];
  const previousColumnOrderNames = columns.map((column) => column.name);
  const nextColumnOrderNames = [...previousColumnOrderNames];
  [nextColumnOrderNames[columnIndex], nextColumnOrderNames[targetIndex]] = [
    nextColumnOrderNames[targetIndex],
    nextColumnOrderNames[columnIndex],
  ];

  await prisma.$transaction(async (tx) => {
    await tx.columnDefinition.update({
      where: {
        id: currentColumn.id,
      },
      data: {
        sortOrder: targetColumn.sortOrder,
      },
    });

    await tx.columnDefinition.update({
      where: {
        id: targetColumn.id,
      },
      data: {
        sortOrder: currentColumn.sortOrder,
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: currentColumn.id,
      targetName: getColumnHistoryName(currentColumn.table, currentColumn.name),
      actionType: ProjectChangeActionType.REORDER,
      summary: getHistorySummary({ targetName: getColumnHistoryName(currentColumn.table, currentColumn.name), targetKind: "컬럼", action: "순서 변경" }),
      before: {
        columns: previousColumnOrderNames,
      },
      after: {
        columns: nextColumnOrderNames,
      },
    });
  });

  revalidateTableManagementPaths(parsed.data.projectId, returnTo);
}

export async function updateColumnAction(formData: FormData) {
  const parsed = updateColumnSchema.safeParse(readForm(formData));
  const returnTo = parsed.success
    ? normalizeCallbackUrl(parsed.data.returnTo) ||
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : "/";

  if (!parsed.success) {
    fail(returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "COLUMN_UPDATE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const column = await prisma.columnDefinition.findFirst({
    where: {
      id: parsed.data.columnId,
      projectId: parsed.data.projectId,
      tableId: parsed.data.tableId,
      table: {
        diagramId: parsed.data.diagramId,
        diagram: {
          folderId: parsed.data.folderId,
        },
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      type: true,
      length: true,
      precision: true,
      scale: true,
      notNull: true,
      defaultValue: true,
      description: true,
      isPrimaryKey: true,
      isUnique: true,
      isIndexed: true,
      table: {
        select: {
          name: true,
          displayName: true,
        },
      },
      constraintColumns: {
        select: {
          constraintId: true,
        },
      },
    },
  });

  if (!column) {
    fail(returnTo, "수정할 컬럼을 찾을 수 없습니다.");
  }

  if (await isColumnNameDuplicated(parsed.data.tableId, parsed.data.name, parsed.data.columnId)) {
    fail(returnTo, "같은 테이블에 이미 사용 중인 컬럼명입니다.");
  }

  await assertColumnTypeAllowedForProject(parsed.data.projectId, parsed.data.type, returnTo);

  const typeMetrics = resolveColumnTypeMetrics(parsed.data.type, parsed.data.length, parsed.data.scale);

  await prisma.$transaction(async (tx) => {
    const updatedColumn = await tx.columnDefinition.update({
      where: {
        id: parsed.data.columnId,
      },
      data: {
        name: parsed.data.name,
        displayName: parsed.data.displayName,
        type: parsed.data.type,
        length: typeMetrics.length,
        precision: typeMetrics.precision,
        scale: typeMetrics.scale,
        notNull: parsed.data.notNull,
        defaultValue: parsed.data.defaultValue,
        description: parsed.data.description,
        isPrimaryKey: parsed.data.isPrimaryKey,
      },
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const beforeSnapshot = columnSnapshot(column);
    const afterSnapshot = columnSnapshot(updatedColumn);

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: parsed.data.columnId,
      targetName: getColumnHistoryName(column.table, updatedColumn.name),
      actionType: ProjectChangeActionType.UPDATE,
      summary: getHistorySummary({
        targetName: getColumnHistoryName(column.table, updatedColumn.name),
        targetKind: "컬럼",
        action: "수정",
        before: beforeSnapshot,
        after: afterSnapshot,
      }),
      before: beforeSnapshot,
      after: afterSnapshot,
    });
  });

  revalidateTableManagementPaths(parsed.data.projectId, returnTo);
}

export async function bulkUpdateColumnsAction(formData: FormData) {
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = bulkUpdateColumnsSchema.safeParse({
    ...readForm(formData),
    returnTo: returnToFromForm,
  });
  const returnTo = parsed.success
    ? parsed.data.returnTo || `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : returnToFromForm || "/";

  if (!parsed.success) {
    fail(returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const columnIds = readFormList(formData, "columnIds");
  if (columnIds.length === 0) {
    fail(returnTo, "일괄 변경할 컬럼을 선택하세요.");
  }

  if (!parsed.data.applyNotNull && !parsed.data.applyDefaultValue && !parsed.data.applyDescription) {
    fail(returnTo, "일괄 변경할 속성을 선택하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "COLUMN_BULK_UPDATE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
    },
  });

  if (!table) {
    fail(returnTo, "일괄 변경할 테이블을 찾을 수 없습니다.");
  }

  const columns = await prisma.columnDefinition.findMany({
    where: {
      id: {
        in: columnIds,
      },
      projectId: parsed.data.projectId,
      tableId: parsed.data.tableId,
    },
    select: {
      id: true,
      name: true,
      notNull: true,
      defaultValue: true,
      description: true,
      isPrimaryKey: true,
    },
  });

  if (columns.length !== columnIds.length) {
    fail(returnTo, "같은 테이블의 컬럼만 일괄 변경할 수 있습니다.");
  }

  if (columns.some((column) => column.isPrimaryKey)) {
    fail(returnTo, "기본키 컬럼은 일괄 변경 대상에 포함할 수 없습니다.");
  }

  const updateData: {
    notNull?: boolean;
    defaultValue?: string | null;
    description?: string | null;
  } = {};

  if (parsed.data.applyNotNull) {
    updateData.notNull = parsed.data.notNull;
  }

  if (parsed.data.applyDefaultValue) {
    updateData.defaultValue = parsed.data.defaultValue;
  }

  if (parsed.data.applyDescription) {
    updateData.description = parsed.data.description;
  }

  await prisma.$transaction(async (tx) => {
    await tx.columnDefinition.updateMany({
      where: {
        id: {
          in: columnIds,
        },
        projectId: parsed.data.projectId,
        tableId: parsed.data.tableId,
        isPrimaryKey: false,
      },
      data: updateData,
    });

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: parsed.data.tableId,
      targetName: `${getTableHistoryName(table)} 컬럼 일괄 변경`,
      actionType: ProjectChangeActionType.UPDATE,
      summary: getHistorySummary({ targetName: getTableHistoryName(table), targetKind: "테이블 컬럼", action: `${columnIds.length}개 일괄 변경` }),
      before: {
        columns: columns.map((column) => ({
          name: column.name,
          notNull: column.notNull,
          defaultValue: column.defaultValue,
          description: column.description,
        })),
      },
      after: {
        ...updateData,
        columns: columnIds.length,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  redirect(appendQuery(returnTo, { bulkUpdated: String(columnIds.length) }));
}

export async function saveColumnGridAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const parsed = saveColumnGridSchema.safeParse(readForm(formData));
  const returnTo = parsed.success
    ? normalizeCallbackUrl(parsed.data.returnTo) ||
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : "/";

  if (!parsed.success) {
    failAction(isPanelMode, returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const deletedColumnIds = formData
    .getAll("deletedColumnId")
    .map((value) => value.toString())
    .filter(Boolean);
  const orderedColumnIds = formData
    .getAll("columnOrder")
    .map((value) => value.toString())
    .filter(Boolean);
  const clickhouseOrderByColumnIds = formData.getAll("clickhouseOrderByColumnId")
    .map((value) => value.toString())
    .filter(Boolean);
  const clickHouseAttributeColumnIds = formData
    .getAll("clickhouseAttributeColumnId")
    .map((value) => value.toString())
    .filter(Boolean);
  let updateRows: Array<z.infer<typeof saveColumnGridUpdateRowSchema>>;

  try {
    updateRows = getColumnGridUpdateRows(formData, parsed.data);
  } catch (error) {
    const message =
      error instanceof z.ZodError ? error.issues[0]?.message ?? "입력값을 확인하세요." : "입력값을 확인하세요.";
    failAction(isPanelMode, returnTo, message);
  }
  let clickHouseColumnAttributeRows: ClickHouseColumnAttributeRow[];

  try {
    clickHouseColumnAttributeRows = getClickHouseColumnAttributeRows(
      formData,
      updateRows.map((row) => row.columnId),
    );
  } catch (error) {
    failAction(isPanelMode, returnTo, error instanceof Error ? error.message : "입력값을 확인하세요.");
  }

  const shouldUpdateColumn = updateRows.length > 0;

  if (updateRows.some((row) => !row.name || !row.type)) {
    failAction(isPanelMode, returnTo, "컬럼명과 타입을 입력하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "COLUMN_GRID_SAVE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      diagramId: parsed.data.diagramId,
      projectId: parsed.data.projectId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      diagram: {
        select: {
          folder: {
            select: {
              project: {
                select: {
                  dbmsType: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!table) {
    failAction(isPanelMode, returnTo, "컬럼을 저장할 테이블을 찾을 수 없습니다.");
  }

  const dbmsType = table.diagram.folder.project.dbmsType;

  if (updateRows.some((row) => !isColumnTypeAllowed(dbmsType as ProjectDbmsType, row.type))) {
    failAction(isPanelMode, returnTo, "현재 프로젝트 DBMS에서 지원하지 않는 컬럼 타입입니다.");
  }

  const existingColumns = await prisma.columnDefinition.findMany({
    where: {
      tableId: parsed.data.tableId,
      projectId: parsed.data.projectId,
    },
    orderBy: [
      {
        sortOrder: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
    select: {
      id: true,
      name: true,
      displayName: true,
      type: true,
      length: true,
      precision: true,
      scale: true,
      notNull: true,
      defaultValue: true,
      description: true,
      isPrimaryKey: true,
      isUnique: true,
      isIndexed: true,
      sortOrder: true,
      constraintColumns: {
        select: {
          constraintId: true,
        },
      },
      dbmsAttributes: {
        orderBy: {
          sortOrder: "asc",
        },
        select: {
          kind: true,
          expression: true,
          sortOrder: true,
        },
      },
    },
  });
  const existingColumnIds = new Set(existingColumns.map((column) => column.id));
  const existingColumnById = new Map(existingColumns.map((column) => [column.id, column]));
  const deletedColumnIdSet = new Set(deletedColumnIds);
  const previousOrderedColumnIds = existingColumns
    .map((column) => column.id)
    .filter((columnId) => !deletedColumnIdSet.has(columnId));
  const previousOrderedColumnNames = existingColumns
    .filter((column) => !deletedColumnIdSet.has(column.id))
    .map((column) => column.name);
  const deletedColumns = existingColumns.filter((column) => deletedColumnIdSet.has(column.id));
  const affectedConstraintIds = [
    ...new Set(
      deletedColumns.flatMap((column) => column.constraintColumns.map((constraintColumn) => constraintColumn.constraintId)),
    ),
  ];

  if (deletedColumnIds.some((columnId) => !existingColumnIds.has(columnId))) {
    failAction(isPanelMode, returnTo, "삭제할 컬럼을 찾을 수 없습니다.");
  }

  if (orderedColumnIds.some((columnId) => !existingColumnIds.has(columnId))) {
    failAction(isPanelMode, returnTo, "순서를 변경할 컬럼을 찾을 수 없습니다.");
  }

  if (updateRows.some((row) => !existingColumnIds.has(row.columnId))) {
    failAction(isPanelMode, returnTo, "수정할 컬럼을 찾을 수 없습니다.");
  }

  if (updateRows.some((row) => deletedColumnIds.includes(row.columnId))) {
    failAction(isPanelMode, returnTo, "삭제 예정인 컬럼은 수정할 수 없습니다.");
  }

  const clickhouseOrderByColumnIdSet = new Set(clickhouseOrderByColumnIds);

  if (clickhouseOrderByColumnIds.length !== clickhouseOrderByColumnIdSet.size) {
    failAction(isPanelMode, returnTo, "ClickHouse ORDER BY 컬럼이 중복되었습니다.");
  }

  if (clickhouseOrderByColumnIds.some((columnId) => !existingColumnIds.has(columnId))) {
    failAction(isPanelMode, returnTo, "ClickHouse ORDER BY 컬럼을 찾을 수 없습니다.");
  }

  if (clickhouseOrderByColumnIds.some((columnId) => deletedColumnIdSet.has(columnId))) {
    failAction(isPanelMode, returnTo, "삭제 예정인 컬럼은 ClickHouse ORDER BY에 포함할 수 없습니다.");
  }

  if (clickhouseOrderByColumnIds.length > 0 && dbmsType !== "CLICKHOUSE") {
    failAction(isPanelMode, returnTo, "ClickHouse 프로젝트에서만 ORDER BY 키를 저장할 수 있습니다.");
  }

  if ((clickHouseColumnAttributeRows.length > 0 || clickHouseAttributeColumnIds.length > 0) && dbmsType !== "CLICKHOUSE") {
    failAction(isPanelMode, returnTo, "ClickHouse 프로젝트에서만 컬럼 추가 속성을 저장할 수 있습니다.");
  }

  const updateRowByColumnId = new Map(updateRows.map((row) => [row.columnId, row]));
  const clickHouseAttributeColumnIdSet = new Set(clickHouseAttributeColumnIds);
  const clickHouseColumnAttributeRowsByColumnId = new Map<string, ClickHouseColumnAttributeRow[]>();

  for (const attributeRow of clickHouseColumnAttributeRows) {
    clickHouseColumnAttributeRowsByColumnId.set(attributeRow.columnId, [
      ...(clickHouseColumnAttributeRowsByColumnId.get(attributeRow.columnId) ?? []),
      attributeRow,
    ]);
  }

  for (const columnId of clickHouseAttributeColumnIdSet) {
    if (!clickHouseColumnAttributeRowsByColumnId.has(columnId)) {
      clickHouseColumnAttributeRowsByColumnId.set(columnId, []);
    }
  }

  try {
    for (const row of updateRows) {
      validateClickHouseColumnAttributes({
        attributes: clickHouseColumnAttributeRowsByColumnId.get(row.columnId) ?? [],
        defaultValue: row.defaultValue,
      });
    }
  } catch (error) {
    failAction(isPanelMode, returnTo, error instanceof Error ? error.message : "입력값을 확인하세요.");
  }

  const nextColumns = existingColumns
    .filter((column) => !deletedColumnIdSet.has(column.id))
    .map((column) => ({
      ...column,
      name: updateRowByColumnId.get(column.id)?.name ?? column.name,
    }));
  const duplicatedColumn = nextColumns.find((column, index) =>
    nextColumns.some(
      (targetColumn, targetIndex) =>
        targetIndex !== index && normalizeNameKey(targetColumn.name) === normalizeNameKey(column.name),
    ),
  );

  if (duplicatedColumn) {
    failAction(isPanelMode, returnTo, "같은 테이블에 이미 사용 중인 컬럼명입니다.");
  }

  const orderedColumnIdSet = new Set(orderedColumnIds);
  const normalizedOrderedColumnIds = [
    ...orderedColumnIds.filter((columnId) => !deletedColumnIdSet.has(columnId)),
    ...existingColumns
      .map((column) => column.id)
      .filter((columnId) => !deletedColumnIdSet.has(columnId) && !orderedColumnIdSet.has(columnId)),
  ];
  const hasColumnOrderChanged = previousOrderedColumnIds.join("|") !== normalizedOrderedColumnIds.join("|");
  const normalizedOrderedColumnNames = normalizedOrderedColumnIds.map((columnId) => existingColumnById.get(columnId)?.name ?? columnId);
  const existingClickHouseOrderByKeys = dbmsType === "CLICKHOUSE"
    ? await prisma.tableClickHouseOrderByKey.findMany({
        where: {
          tableId: parsed.data.tableId,
          projectId: parsed.data.projectId,
        },
        orderBy: {
          sortOrder: "asc",
        },
        select: {
          columnId: true,
        },
      })
    : [];
  const previousClickHouseOrderByColumnIds = existingClickHouseOrderByKeys.map((key) => key.columnId);
  const hasClickHouseOrderByChanged =
    dbmsType === "CLICKHOUSE" && previousClickHouseOrderByColumnIds.join("|") !== clickhouseOrderByColumnIds.join("|");
  const primaryKeyUpdateRows = updateRows.filter((row) => row.isPrimaryKey && !deletedColumnIdSet.has(row.columnId));
  const removedPrimaryKeyRows = updateRows.filter(
    (row) => !row.isPrimaryKey && existingColumnById.get(row.columnId)?.isPrimaryKey,
  );

  const nextPrimaryKeyColumnIds = primaryKeyUpdateRows.map((row) => row.columnId);
  const removePrimaryKeyColumnIds = removedPrimaryKeyRows.map((row) => row.columnId);

  const columnGridResult = await prisma.$transaction(async (tx) => {
    if (deletedColumnIds.length > 0) {
      if (affectedConstraintIds.length > 0) {
        await tx.tableConstraint.deleteMany({
          where: {
            id: {
              in: affectedConstraintIds,
            },
            tableId: parsed.data.tableId,
            projectId: parsed.data.projectId,
          },
        });
      }

      await tx.columnDefinition.deleteMany({
        where: {
          id: {
            in: deletedColumnIds,
          },
          tableId: parsed.data.tableId,
          projectId: parsed.data.projectId,
        },
      });

      await Promise.all(
        deletedColumns.map((column) =>
          createProjectChangeLog(tx, {
            projectId: parsed.data.projectId,
            actorId: user.id,
            targetType: ProjectChangeTargetType.COLUMN,
            targetId: column.id,
            targetName: getColumnHistoryName(table, column.name),
            actionType: ProjectChangeActionType.DELETE,
            summary: getHistorySummary({ targetName: getColumnHistoryName(table, column.name), targetKind: "컬럼", action: "삭제" }),
            before: columnSnapshot(column),
          }),
        ),
      );
    }

    if (shouldUpdateColumn) {
      const updatedColumns = await Promise.all(
        updateRows.map((row) => {
          const typeMetrics = resolveColumnTypeMetrics(row.type, row.length, row.scale);

          return tx.columnDefinition.update({
            where: {
              id: row.columnId,
            },
            data: {
              name: row.name,
              displayName: row.displayName,
              type: row.type,
              length: typeMetrics.length,
              precision: typeMetrics.precision,
              scale: typeMetrics.scale,
              notNull: row.notNull || row.isPrimaryKey,
              defaultValue: row.defaultValue,
              description: row.description,
              isPrimaryKey: row.isPrimaryKey,
            },
          });
        }),
      );

      for (const updatedColumn of updatedColumns) {
        const previousColumn = existingColumnById.get(updatedColumn.id);

        if (!previousColumn) {
          continue;
        }

        const beforeSnapshot = columnSnapshot(previousColumn);
        const nextDbmsAttributes = dbmsType === "CLICKHOUSE"
          ? clickHouseColumnAttributeRowsByColumnId.get(updatedColumn.id) ?? previousColumn.dbmsAttributes
          : previousColumn.dbmsAttributes;

        const afterSnapshot = columnSnapshot({
          ...updatedColumn,
          dbmsAttributes: nextDbmsAttributes,
        });

        if (dbmsType === "CLICKHOUSE" && clickHouseColumnAttributeRowsByColumnId.has(updatedColumn.id)) {
          await tx.columnDbmsAttribute.deleteMany({
            where: {
              columnId: updatedColumn.id,
              projectId: parsed.data.projectId,
              tableId: parsed.data.tableId,
            },
          });

          const nextAttributeRows = clickHouseColumnAttributeRowsByColumnId.get(updatedColumn.id) ?? [];

          if (nextAttributeRows.length > 0) {
            await tx.columnDbmsAttribute.createMany({
              data: nextAttributeRows
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((attribute, index) => ({
                  columnId: updatedColumn.id,
                  expression: attribute.expression,
                  kind: attribute.kind,
                  projectId: parsed.data.projectId,
                  sortOrder: index + 1,
                  tableId: parsed.data.tableId,
                })),
            });
          }
        }

        if (isSameChangeSnapshot(beforeSnapshot, afterSnapshot)) {
          continue;
        }

        const hasClickHouseAttributesChanged =
          JSON.stringify(beforeSnapshot.dbmsAttributes) !== JSON.stringify(afterSnapshot.dbmsAttributes);

        await createProjectChangeLog(tx, {
          projectId: parsed.data.projectId,
          actorId: user.id,
          targetType: ProjectChangeTargetType.COLUMN,
          targetId: updatedColumn.id,
          targetName: getColumnHistoryName(table, updatedColumn.name),
          actionType: ProjectChangeActionType.UPDATE,
          summary: getHistorySummary({
            targetName: getColumnHistoryName(table, updatedColumn.name),
            targetKind: hasClickHouseAttributesChanged ? "ClickHouse 컬럼 추가 속성" : "컬럼",
            action: "수정",
            before: beforeSnapshot,
            after: afterSnapshot,
          }),
          before: beforeSnapshot,
          after: afterSnapshot,
        });
      }
    }

    await Promise.all(
      normalizedOrderedColumnIds.map((columnId, index) =>
        tx.columnDefinition.update({
          where: {
            id: columnId,
          },
          data: {
            sortOrder: index + 1,
          },
        }),
      ),
    );

    if (hasColumnOrderChanged) {
      await createProjectChangeLog(tx, {
        projectId: parsed.data.projectId,
        actorId: user.id,
        targetType: ProjectChangeTargetType.COLUMN,
        targetId: parsed.data.tableId,
        targetName: `${getTableHistoryName(table)} 컬럼 순서`,
        actionType: ProjectChangeActionType.REORDER,
        summary: getHistorySummary({ targetName: getTableHistoryName(table), targetKind: "테이블 컬럼", action: "순서 변경" }),
        before: {
          columns: previousOrderedColumnNames,
        },
        after: {
          columns: normalizedOrderedColumnNames,
        },
      });
    }

    if (dbmsType === "CLICKHOUSE") {
      await tx.tableClickHouseOrderByKey.deleteMany({
        where: {
          tableId: parsed.data.tableId,
          projectId: parsed.data.projectId,
        },
      });

      if (clickhouseOrderByColumnIds.length > 0) {
        await tx.tableClickHouseOrderByKey.createMany({
          data: clickhouseOrderByColumnIds.map((columnId, index) => ({
            columnId,
            projectId: parsed.data.projectId,
            sortOrder: index + 1,
            tableId: parsed.data.tableId,
          })),
        });
      }

      if (hasClickHouseOrderByChanged) {
        await createProjectChangeLog(tx, {
          projectId: parsed.data.projectId,
          actorId: user.id,
          targetType: ProjectChangeTargetType.COLUMN,
          targetId: parsed.data.tableId,
          targetName: `${getTableHistoryName(table)} ClickHouse ORDER BY`,
          actionType: ProjectChangeActionType.UPDATE,
          summary: getHistorySummary({ targetName: getTableHistoryName(table), targetKind: "테이블 ClickHouse ORDER BY", action: "변경" }),
          before: {
            columns: previousClickHouseOrderByColumnIds.map((columnId) => existingColumnById.get(columnId)?.name ?? columnId),
          },
          after: {
            columns: clickhouseOrderByColumnIds.map((columnId) => existingColumnById.get(columnId)?.name ?? columnId),
          },
        });
      }
    }

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const syncedConstraints = await syncPrimaryKeyConstraintFromColumnKeys(tx, {
      actorId: user.id,
      isPanelMode,
      nextPrimaryKeyColumnIds,
      projectId: parsed.data.projectId,
      removePrimaryKeyColumnIds,
      returnTo,
      table,
      tableId: parsed.data.tableId,
    });

    return {
      constraints: syncedConstraints,
    };
  }).catch(async (error) => {
    await recordProjectSaveActionError({
      actorId: user.id,
      diagramId: parsed.data.diagramId,
      error,
      folderId: parsed.data.folderId,
      operation: "COLUMN_GRID_SAVE",
      projectId: parsed.data.projectId,
      targetId: parsed.data.tableId,
      targetType: "TABLE",
    });
    throw error;
  });

  revalidateTableManagementPaths(parsed.data.projectId, returnTo);
  return columnGridResult;
}

export async function deleteColumnAction(formData: FormData) {
  const parsed = deleteColumnSchema.safeParse(readForm(formData));
  const returnTo = parsed.success
    ? normalizeCallbackUrl(parsed.data.returnTo) ||
      `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : "/";

  if (!parsed.success) {
    fail(returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockTokenFromForm({
    folderId: parsed.data.folderId,
    formData,
    isPanelMode: false,
    operation: "COLUMN_DELETE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const column = await prisma.columnDefinition.findFirst({
    where: {
      id: parsed.data.columnId,
      projectId: parsed.data.projectId,
      tableId: parsed.data.tableId,
      table: {
        diagramId: parsed.data.diagramId,
        diagram: {
          folderId: parsed.data.folderId,
        },
      },
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      type: true,
      length: true,
      precision: true,
      scale: true,
      notNull: true,
      defaultValue: true,
      description: true,
      isPrimaryKey: true,
      isUnique: true,
      isIndexed: true,
      table: {
        select: {
          name: true,
          displayName: true,
        },
      },
      constraintColumns: {
        select: {
          constraintId: true,
        },
      },
    },
  });

  if (!column) {
    fail(returnTo, "삭제할 컬럼을 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    const affectedConstraintIds = [...new Set(column.constraintColumns.map((constraintColumn) => constraintColumn.constraintId))];

    if (affectedConstraintIds.length > 0) {
      await tx.tableConstraint.deleteMany({
        where: {
          id: {
            in: affectedConstraintIds,
          },
          tableId: parsed.data.tableId,
          projectId: parsed.data.projectId,
        },
      });
    }

    await tx.columnDefinition.delete({
      where: {
        id: parsed.data.columnId,
      },
    });

    const remainingColumns = await tx.columnDefinition.findMany({
      where: {
        tableId: parsed.data.tableId,
      },
      orderBy: [
        {
          sortOrder: "asc",
        },
        {
          createdAt: "asc",
        },
      ],
      select: {
        id: true,
      },
    });

    await Promise.all(
      remainingColumns.map((remainingColumn, index) =>
        tx.columnDefinition.update({
          where: {
            id: remainingColumn.id,
          },
          data: {
            sortOrder: index + 1,
          },
        }),
      ),
    );

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: parsed.data.columnId,
      targetName: getColumnHistoryName(column.table, column.name),
      actionType: ProjectChangeActionType.DELETE,
      summary: getHistorySummary({ targetName: getColumnHistoryName(column.table, column.name), targetKind: "컬럼", action: "삭제" }),
      before: columnSnapshot(column),
    });
  });

  revalidateTableManagementPaths(parsed.data.projectId, returnTo);
}

export async function saveConstraintAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = constraintSchema.safeParse({
    ...readForm(formData),
    columnIds: readFormList(formData, "columnIds"),
    returnTo: returnToFromForm,
  });
  const returnTo = parsed.success
    ? parsed.data.returnTo || `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : returnToFromForm || "/";

  if (!parsed.success) {
    failAction(isPanelMode, returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const columnIds = parsed.data.columnIds ?? [];
  if (columnIds.length === 0) {
    failAction(isPanelMode, returnTo, `${constraintTypeLabel(parsed.data.type)} 제약조건에 포함할 컬럼을 선택하세요.`);
  }

  if (new Set(columnIds).size !== columnIds.length) {
    failAction(isPanelMode, returnTo, "같은 컬럼을 제약조건에 중복 포함할 수 없습니다.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "CONSTRAINT_SAVE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const table = await prisma.tableNode.findFirst({
    where: {
      id: parsed.data.tableId,
      projectId: parsed.data.projectId,
      diagramId: parsed.data.diagramId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    include: {
      columns: {
        where: {
          id: {
            in: columnIds,
          },
        },
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!table || table.columns.length !== columnIds.length) {
    failAction(isPanelMode, returnTo, "제약조건에 포함할 테이블 또는 컬럼을 찾을 수 없습니다.");
  }

  if (parsed.data.type === TableConstraintType.PRIMARY_KEY) {
    const existingPrimaryKey = await prisma.tableConstraint.findFirst({
      where: {
        tableId: parsed.data.tableId,
        type: TableConstraintType.PRIMARY_KEY,
        ...(parsed.data.constraintId
          ? {
              id: {
                not: parsed.data.constraintId,
              },
            }
          : {}),
      },
    });

    if (existingPrimaryKey) {
      failAction(isPanelMode, returnTo, "테이블에는 PK 제약조건을 하나만 만들 수 있습니다.");
    }
  }

  const orderedColumnNames = columnIds.map((columnId) => table.columns.find((column) => column.id === columnId)?.name ?? "");
  const requestedName = parsed.data.name?.trim() || null;
  const constraintName =
    requestedName ??
    (await buildConstraintName(
      parsed.data.projectId,
      parsed.data.tableId,
      table.name,
      parsed.data.type,
      orderedColumnNames,
      parsed.data.constraintId,
    ));
  const nameKey = normalizeNameKey(constraintName);
  const duplicatedConstraint = await prisma.tableConstraint.findFirst({
    where: {
      tableId: parsed.data.tableId,
      nameKey,
      ...(parsed.data.constraintId
        ? {
            id: {
              not: parsed.data.constraintId,
            },
          }
        : {}),
    },
  });

  if (duplicatedConstraint) {
    failAction(isPanelMode, returnTo, "같은 테이블에 이미 사용 중인 제약조건 이름입니다.");
  }

  const existingConstraint = parsed.data.constraintId
    ? await prisma.tableConstraint.findFirst({
        where: {
          id: parsed.data.constraintId,
          projectId: parsed.data.projectId,
          tableId: parsed.data.tableId,
        },
        include: {
          columns: {
            orderBy: {
              sortOrder: "asc",
            },
            include: {
              column: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      })
    : null;

  const savedConstraint = await prisma.$transaction(async (tx) => {
    const constraint = parsed.data.constraintId
      ? await tx.tableConstraint.update({
          where: {
            id: parsed.data.constraintId,
          },
          data: {
            name: constraintName,
            nameKey,
            type: parsed.data.type,
            nameSource: requestedName ? ConstraintNameSource.MANUAL : ConstraintNameSource.AUTO,
          },
        })
      : await tx.tableConstraint.create({
          data: {
            projectId: parsed.data.projectId,
            tableId: parsed.data.tableId,
            name: constraintName,
            nameKey,
            type: parsed.data.type,
            nameSource: requestedName ? ConstraintNameSource.MANUAL : ConstraintNameSource.AUTO,
          },
        });

    await tx.tableConstraintColumn.deleteMany({
      where: {
        constraintId: constraint.id,
      },
    });
    await tx.tableConstraintColumn.createMany({
      data: columnIds.map((columnId, index) => ({
        constraintId: constraint.id,
        columnId,
        sortOrder: index + 1,
      })),
    });

    await syncColumnConstraintFlags(tx, parsed.data.tableId);

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const beforeSnapshot = existingConstraint
      ? {
          name: existingConstraint.name,
          type: existingConstraint.type,
          columns: existingConstraint.columns.map((column) => column.column.name),
        }
      : null;
    const afterSnapshot = {
      name: constraint.name,
      type: constraint.type,
      columns: orderedColumnNames,
    };

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.CONSTRAINT,
      targetId: constraint.id,
      targetName: getConstraintHistoryName(table, constraint.name),
      actionType: parsed.data.constraintId ? ProjectChangeActionType.UPDATE : ProjectChangeActionType.CREATE,
      summary: getHistorySummary({
        targetName: getConstraintHistoryName(table, constraint.name),
        targetKind: `${constraintTypeLabel(constraint.type)} 제약조건`,
        action: parsed.data.constraintId ? "수정" : "생성",
        ...(parsed.data.constraintId ? { before: beforeSnapshot, after: afterSnapshot } : {}),
      }),
      before: beforeSnapshot,
      after: afterSnapshot,
    });

    return {
      columns: columnIds.map((columnId, index) => {
        const column = table.columns.find((currentColumn) => currentColumn.id === columnId);

        return {
          id: columnId,
          displayName: "",
          name: column?.name ?? "",
          sortOrder: index + 1,
        };
      }),
      id: constraint.id,
      name: constraint.name,
      nameSource: constraint.nameSource,
      type: constraint.type,
    };
  });

  if (!isPanelMode) {
    revalidateTableManagementPaths(parsed.data.projectId, returnTo);
    redirect(returnTo);
  }
  return {
    constraint: savedConstraint,
  };
}

export async function deleteConstraintAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = deleteConstraintSchema.safeParse({
    ...readForm(formData),
    returnTo: returnToFromForm,
  });
  const returnTo = parsed.success
    ? parsed.data.returnTo || `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.tableId}`
    : returnToFromForm || "/";

  if (!parsed.success) {
    failAction(isPanelMode, returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "CONSTRAINT_DELETE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const constraint = await prisma.tableConstraint.findFirst({
    where: {
      id: parsed.data.constraintId,
      projectId: parsed.data.projectId,
      tableId: parsed.data.tableId,
      table: {
        diagramId: parsed.data.diagramId,
      },
    },
    include: {
      table: {
        select: {
          name: true,
          displayName: true,
        },
      },
      columns: {
        orderBy: {
          sortOrder: "asc",
        },
        include: {
          column: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!constraint) {
    failAction(isPanelMode, returnTo, "삭제할 제약조건을 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.tableConstraint.delete({
      where: {
        id: parsed.data.constraintId,
      },
    });

    await syncColumnConstraintFlags(tx, parsed.data.tableId);

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.CONSTRAINT,
      targetId: parsed.data.constraintId,
      targetName: getConstraintHistoryName(constraint.table, constraint.name),
      actionType: ProjectChangeActionType.DELETE,
      summary: getHistorySummary({
        targetName: getConstraintHistoryName(constraint.table, constraint.name),
        targetKind: `${constraintTypeLabel(constraint.type)} 제약조건`,
        action: "삭제",
      }),
      before: {
        name: constraint.name,
        type: constraint.type,
        columns: constraint.columns.map((column) => column.column.name),
      },
    });
  });

  if (!isPanelMode) {
    revalidateTableManagementPaths(parsed.data.projectId, returnTo);
    redirect(returnTo);
  }
  return {
    deletedConstraintId: parsed.data.constraintId,
  };
}

export async function createRelationshipAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = relationshipSchema.safeParse({
    ...readForm(formData),
    returnTo: returnToFromForm,
  });
  const returnTo = parsed.success
    ? parsed.data.returnTo || `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&tableId=${parsed.data.foreignKeyTableId}`
    : returnToFromForm || "/";

  if (!parsed.success) {
    failAction(isPanelMode, returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  if (parsed.data.foreignKeyColumnId === parsed.data.referencedColumnId) {
    failAction(isPanelMode, returnTo, "같은 컬럼끼리는 관계를 만들 수 없습니다.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "RELATIONSHIP_CREATE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const shouldCreateForeignKey = parsed.data.foreignKeyColumnId === "__create__";

  const [foreignKeyTable, referencedTable, referencedColumn] = await Promise.all([
    prisma.tableNode.findFirst({
      where: {
        id: parsed.data.foreignKeyTableId,
        projectId: parsed.data.projectId,
        diagramId: parsed.data.diagramId,
        diagram: {
          folderId: parsed.data.folderId,
        },
      },
      include: {
        columns: {
          select: {
            id: true,
            name: true,
            type: true,
            length: true,
            precision: true,
            scale: true,
            isPrimaryKey: true,
            sortOrder: true,
          },
        },
      },
    }),
    prisma.tableNode.findFirst({
      where: {
        id: parsed.data.referencedTableId,
        projectId: parsed.data.projectId,
        diagramId: parsed.data.diagramId,
        diagram: {
          folderId: parsed.data.folderId,
        },
      },
      include: {
        columns: {
          select: {
            id: true,
            name: true,
            type: true,
            length: true,
            precision: true,
            scale: true,
            isPrimaryKey: true,
          },
        },
      },
    }),
    prisma.columnDefinition.findFirst({
      where: {
        id: parsed.data.referencedColumnId,
        tableId: parsed.data.referencedTableId,
        projectId: parsed.data.projectId,
        table: {
          diagramId: parsed.data.diagramId,
          diagram: {
            folderId: parsed.data.folderId,
          },
        },
      },
    }),
  ]);

  if (!foreignKeyTable || !referencedTable || !referencedColumn) {
    failAction(isPanelMode, returnTo, "같은 ERD의 컬럼끼리만 관계를 만들 수 있습니다.");
  }

  if (parsed.data.relationshipType === RelationshipType.MANY_TO_MANY) {
    const firstColumn = foreignKeyTable.columns.find((column) => column.id === parsed.data.foreignKeyColumnId);
    const secondColumn = referencedTable.columns.find((column) => column.id === parsed.data.referencedColumnId);

    if (!firstColumn || !secondColumn) {
      failAction(isPanelMode, returnTo, "같은 ERD의 컬럼끼리만 관계를 만들 수 있습니다.");
    }

    const existingManyToManyRelationships = await prisma.relationship.findMany({
      where: {
        diagramId: parsed.data.diagramId,
        projectId: parsed.data.projectId,
        manyToManyGroupId: { not: null },
        referencedTableId: {
          in: [foreignKeyTable.id, referencedTable.id],
        },
      },
      select: {
        manyToManyGroupId: true,
        referencedTableId: true,
      },
    });
    const manyToManyReferencesByGroupId = new Map<string, Set<string>>();
    existingManyToManyRelationships.forEach((relationship) => {
      if (!relationship.manyToManyGroupId) {
        return;
      }

      const referencedTableIds = manyToManyReferencesByGroupId.get(relationship.manyToManyGroupId) ?? new Set<string>();
      referencedTableIds.add(relationship.referencedTableId);
      manyToManyReferencesByGroupId.set(relationship.manyToManyGroupId, referencedTableIds);
    });
    const hasDuplicatedManyToManyPair = [...manyToManyReferencesByGroupId.values()].some(
      (referencedTableIds) => referencedTableIds.has(foreignKeyTable.id) && referencedTableIds.has(referencedTable.id),
    );

    if (hasDuplicatedManyToManyPair) {
      failAction(isPanelMode, returnTo, "이미 같은 두 테이블의 N:M 관계가 있습니다.");
    }

    const existingTables = await prisma.tableNode.findMany({
      where: {
        diagramId: parsed.data.diagramId,
        projectId: parsed.data.projectId,
      },
      select: {
        name: true,
      },
    });
    const existingTableNameKeys = new Set(existingTables.map((table) => normalizeNameKey(table.name)));
    const joinPlan = buildJoinTablePlan({
      sourceTableName: foreignKeyTable.name,
      targetTableName: referencedTable.name,
      sourceTablePosition: { x: foreignKeyTable.positionX, y: foreignKeyTable.positionY },
      targetTablePosition: { x: referencedTable.positionX, y: referencedTable.positionY },
    });
    let joinTableName = joinPlan.tableName;
    let suffix = 2;
    while (existingTableNameKeys.has(normalizeNameKey(joinTableName))) {
      joinTableName = `${joinPlan.tableName}_${suffix}`;
      suffix += 1;
    }

    const manyToManyGroupId = randomUUID();

    await prisma.$transaction(async (tx) => {
      const joinTable = await tx.tableNode.create({
        data: {
          projectId: parsed.data.projectId,
          diagramId: parsed.data.diagramId,
          name: joinTableName,
          displayName: joinTableName,
          description: `${foreignKeyTable.name}와 ${referencedTable.name}의 N:M 조인 테이블`,
          positionX: joinPlan.positionX,
          positionY: joinPlan.positionY,
        },
      });
      const sourceJoinColumn = await tx.columnDefinition.create({
        data: {
          projectId: parsed.data.projectId,
          tableId: joinTable.id,
          name: joinPlan.sourceColumnName,
          type: firstColumn.type,
          length: firstColumn.length,
          precision: firstColumn.precision,
          scale: firstColumn.scale,
          notNull: true,
          isPrimaryKey: true,
          sortOrder: 1,
        },
      });
      const targetJoinColumn = await tx.columnDefinition.create({
        data: {
          projectId: parsed.data.projectId,
          tableId: joinTable.id,
          name: joinPlan.targetColumnName,
          type: secondColumn.type,
          length: secondColumn.length,
          precision: secondColumn.precision,
          scale: secondColumn.scale,
          notNull: true,
          isPrimaryKey: true,
          sortOrder: 2,
        },
      });
      const pkName = `PK_${joinTableName.toLocaleUpperCase("en-US")}`;
      const pkConstraint = await tx.tableConstraint.create({
        data: {
          projectId: parsed.data.projectId,
          tableId: joinTable.id,
          type: TableConstraintType.PRIMARY_KEY,
          name: pkName,
          nameKey: normalizeNameKey(pkName),
        },
      });
      await tx.tableConstraintColumn.createMany({
        data: [
          {
            constraintId: pkConstraint.id,
            columnId: sourceJoinColumn.id,
            sortOrder: 1,
          },
          {
            constraintId: pkConstraint.id,
            columnId: targetJoinColumn.id,
            sortOrder: 2,
          },
        ],
      });
      await tx.relationship.createMany({
        data: [
          {
            projectId: parsed.data.projectId,
            diagramId: parsed.data.diagramId,
            relationshipType: RelationshipType.MANY_TO_ONE,
            manyToManyGroupId,
            foreignKeyTableId: joinTable.id,
            foreignKeyColumnId: sourceJoinColumn.id,
            referencedTableId: foreignKeyTable.id,
            referencedColumnId: firstColumn.id,
          },
          {
            projectId: parsed.data.projectId,
            diagramId: parsed.data.diagramId,
            relationshipType: RelationshipType.MANY_TO_ONE,
            manyToManyGroupId,
            foreignKeyTableId: joinTable.id,
            foreignKeyColumnId: targetJoinColumn.id,
            referencedTableId: referencedTable.id,
            referencedColumnId: secondColumn.id,
          },
        ],
      });

      await tx.diagram.update({
        where: {
          id: parsed.data.diagramId,
        },
        data: {
          updatedById: user.id,
        },
      });

      await createProjectChangeLog(tx, {
        projectId: parsed.data.projectId,
        actorId: user.id,
        targetType: ProjectChangeTargetType.RELATIONSHIP,
        targetId: joinTable.id,
        targetName: joinTableName,
        actionType: ProjectChangeActionType.CREATE,
        summary: getHistorySummary({ targetName: joinTableName, targetKind: "N:M 조인 테이블", action: "생성" }),
        after: {
          joinTable: joinTableName,
          sourceColumn: getColumnHistoryName(joinTable, sourceJoinColumn.name),
          targetColumn: getColumnHistoryName(joinTable, targetJoinColumn.name),
          relationships: 2,
        },
      });
    });

    revalidatePath(`/projects/${parsed.data.projectId}`);
    if (isPanelMode) {
      return {
        createdRelationshipCount: 2,
      };
    }
    redirect(returnTo);
  }

  let foreignKeyColumn = shouldCreateForeignKey
    ? null
    : await prisma.columnDefinition.findFirst({
        where: {
          id: parsed.data.foreignKeyColumnId,
          tableId: parsed.data.foreignKeyTableId,
          projectId: parsed.data.projectId,
          table: {
            diagramId: parsed.data.diagramId,
            diagram: {
              folderId: parsed.data.folderId,
            },
          },
        },
      });

  if (!shouldCreateForeignKey && !foreignKeyColumn) {
    failAction(isPanelMode, returnTo, "같은 ERD의 컬럼끼리만 관계를 만들 수 있습니다.");
  }

  if (shouldCreateForeignKey) {
    const newColumnName = parsed.data.newForeignKeyColumnName || `${referencedTable.name}_id`;
    const duplicatedColumnName = foreignKeyTable.columns.some(
      (column) => normalizeNameKey(column.name) === normalizeNameKey(newColumnName),
    );

    if (duplicatedColumnName) {
      failAction(isPanelMode, returnTo, "같은 테이블에 이미 사용 중인 컬럼명입니다.");
    }

    const nextSortOrder = Math.max(0, ...foreignKeyTable.columns.map((column) => column.sortOrder)) + 1;
    const requestedType = parsed.data.newForeignKeyColumnType;
    if (requestedType) {
      await assertColumnTypeAllowedForProject(parsed.data.projectId, requestedType, returnTo);
    }
    const typeMetrics = requestedType
      ? resolveColumnTypeMetrics(requestedType, null, null)
      : {
          length: referencedColumn.length,
          precision: referencedColumn.precision,
          scale: referencedColumn.scale,
        };

    foreignKeyColumn = await prisma.columnDefinition.create({
      data: {
        projectId: parsed.data.projectId,
        tableId: parsed.data.foreignKeyTableId,
        name: newColumnName,
        type: requestedType || referencedColumn.type,
        length: typeMetrics.length,
        precision: typeMetrics.precision,
        scale: typeMetrics.scale,
        notNull: false,
        sortOrder: nextSortOrder,
      },
    });
  }

  if (!foreignKeyColumn) {
    failAction(isPanelMode, returnTo, "같은 ERD의 컬럼끼리만 관계를 만들 수 있습니다.");
  }

  let uniqueConstraintName: string | null = null;
  if (parsed.data.relationshipType === RelationshipType.ONE_TO_ONE && parsed.data.createUniqueConstraint) {
    const baseUniqueConstraintName = await buildConstraintName(
      parsed.data.projectId,
      parsed.data.foreignKeyTableId,
      foreignKeyTable.name,
      TableConstraintType.UNIQUE,
      [foreignKeyColumn.name],
    );
    const existingConstraintNameKeys = new Set(
      (
        await prisma.tableConstraint.findMany({
          where: {
            tableId: parsed.data.foreignKeyTableId,
            projectId: parsed.data.projectId,
          },
          select: {
            nameKey: true,
          },
        })
      ).map((constraint) => constraint.nameKey),
    );
    uniqueConstraintName = baseUniqueConstraintName;
    let suffix = 2;
    while (existingConstraintNameKeys.has(normalizeNameKey(uniqueConstraintName))) {
      uniqueConstraintName = `${baseUniqueConstraintName}_${suffix}`;
      suffix += 1;
    }
  }

  const duplicated = await prisma.relationship.findFirst({
    where: {
      diagramId: parsed.data.diagramId,
      foreignKeyColumnId: foreignKeyColumn.id,
      referencedColumnId: parsed.data.referencedColumnId,
    },
  });

  if (duplicated) {
    failAction(isPanelMode, returnTo, "이미 같은 컬럼 조합의 관계가 있습니다.");
  }

  const createdRelationship = await prisma.$transaction(async (tx) => {
    const relationship = await tx.relationship.create({
      data: {
        projectId: parsed.data.projectId,
        diagramId: parsed.data.diagramId,
        relationshipType: parsed.data.relationshipType,
        foreignKeyTableId: parsed.data.foreignKeyTableId,
        foreignKeyColumnId: foreignKeyColumn.id,
        referencedTableId: parsed.data.referencedTableId,
        referencedColumnId: parsed.data.referencedColumnId,
      },
    });

    if (parsed.data.relationshipType === RelationshipType.ONE_TO_ONE && parsed.data.createUniqueConstraint && uniqueConstraintName) {
      const existingUniqueConstraint = await tx.tableConstraint.findFirst({
        where: {
          tableId: parsed.data.foreignKeyTableId,
          projectId: parsed.data.projectId,
          type: {
            in: [TableConstraintType.PRIMARY_KEY, TableConstraintType.UNIQUE],
          },
          columns: {
            some: {
              columnId: foreignKeyColumn.id,
            },
          },
        },
        select: {
          id: true,
        },
      });

      if (!existingUniqueConstraint) {
        const uniqueConstraint = await tx.tableConstraint.create({
          data: {
            projectId: parsed.data.projectId,
            tableId: parsed.data.foreignKeyTableId,
            type: TableConstraintType.UNIQUE,
            name: uniqueConstraintName,
            nameKey: normalizeNameKey(uniqueConstraintName),
          },
        });

        await tx.tableConstraintColumn.create({
          data: {
            constraintId: uniqueConstraint.id,
            columnId: foreignKeyColumn.id,
            sortOrder: 1,
          },
        });

        await tx.columnDefinition.update({
          where: {
            id: foreignKeyColumn.id,
          },
          data: {
            isUnique: true,
          },
        });
      }
    }

    await tx.diagram.update({
      where: {
        id: parsed.data.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const name = `${relationshipEndpointName(foreignKeyTable, foreignKeyColumn)} -> ${relationshipEndpointName(referencedTable, referencedColumn)}`;
    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.RELATIONSHIP,
      targetId: relationship.id,
      targetName: name,
      actionType: ProjectChangeActionType.CREATE,
      summary: getHistorySummary({ targetName: name, targetKind: "관계", action: "생성" }),
      after: {
        foreignKey: relationshipEndpointName(foreignKeyTable, foreignKeyColumn),
        referenced: relationshipEndpointName(referencedTable, referencedColumn),
      },
    });

    return relationship;
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  if (isPanelMode) {
    return {
      createdRelationshipId: createdRelationship.id,
    };
  }
  redirect(returnTo);
}

export async function deleteRelationshipAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = deleteRelationshipSchema.safeParse({
    ...readForm(formData),
    returnTo: returnToFromForm,
  });
  const returnTo = parsed.success
    ? parsed.data.returnTo || `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}`
    : returnToFromForm || "/";

  if (!parsed.success) {
    failAction(isPanelMode, returnTo, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "RELATIONSHIP_DELETE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const relationship = await prisma.relationship.findFirst({
    where: {
      id: parsed.data.relationshipId,
      projectId: parsed.data.projectId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    include: {
      foreignKeyTable: {
        select: {
          name: true,
        },
      },
      foreignKeyColumn: {
        select: {
          name: true,
        },
      },
      referencedTable: {
        select: {
          name: true,
        },
      },
      referencedColumn: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!relationship) {
    failAction(isPanelMode, returnTo, "삭제할 관계를 찾을 수 없습니다.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.relationship.delete({
      where: {
        id: parsed.data.relationshipId,
      },
    });

    await tx.diagram.update({
      where: {
        id: relationship.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const name = relationshipName(relationship);
    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.RELATIONSHIP,
      targetId: parsed.data.relationshipId,
      targetName: name,
      actionType: ProjectChangeActionType.DELETE,
      summary: getHistorySummary({ targetName: name, targetKind: "관계", action: "삭제" }),
      before: {
        foreignKey: `${relationship.foreignKeyTable.name}.${relationship.foreignKeyColumn.name}`,
        referenced: `${relationship.referencedTable.name}.${relationship.referencedColumn.name}`,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  if (!isPanelMode) {
    redirect(returnTo);
  }
  return {
    deletedRelationshipId: parsed.data.relationshipId,
  };
}

export async function updateRelationshipRouteAction(formData: FormData) {
  const isPanelMode = formData.get("panelMode") === "1";
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const parsed = updateRelationshipRouteSchema.safeParse({
    ...readForm(formData),
    returnTo: returnToFromForm,
  });
  const returnTo = parsed.success
    ? parsed.data.returnTo || `/projects/${parsed.data.projectId}?folderId=${parsed.data.folderId}&relationshipId=${parsed.data.relationshipId}`
    : returnToFromForm || "/";

  if (!parsed.success) {
    failAction(isPanelMode, returnTo, parsed.error.issues[0]?.message ?? "관계선 위치를 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectEditor(parsed.data.projectId, user.id);
  await assertCurrentFolderEditLockToken({
    editLockToken: parsed.data.editLockToken,
    folderId: parsed.data.folderId,
    isPanelMode,
    operation: "RELATIONSHIP_ROUTE_SAVE",
    projectId: parsed.data.projectId,
    returnTo,
    userId: user.id,
  });

  const relationship = await prisma.relationship.findFirst({
    where: {
      id: parsed.data.relationshipId,
      projectId: parsed.data.projectId,
      diagram: {
        folderId: parsed.data.folderId,
      },
    },
    include: {
      foreignKeyTable: {
        select: {
          name: true,
        },
      },
      foreignKeyColumn: {
        select: {
          name: true,
        },
      },
      referencedTable: {
        select: {
          name: true,
        },
      },
      referencedColumn: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!relationship) {
    failAction(isPanelMode, returnTo, "위치를 저장할 관계를 찾을 수 없습니다.");
  }

  const routeBendOffsetX = Math.round(parsed.data.bendOffsetX);
  const routeBendOffsetY = Math.round(parsed.data.bendOffsetY);
  const routeSourceOffsetY = Math.round(parsed.data.sourceOffsetY);
  const routeTargetOffsetX = Math.round(parsed.data.targetOffsetX);
  const routeTargetOffsetY = Math.round(parsed.data.targetOffsetY);
  const routeTargetCornerOffsetY = Math.round(parsed.data.targetCornerOffsetY);

  let nextRouteWaypoints = parseRelationshipRouteWaypoints(relationship.routeWaypoints);
  if (parsed.data.routeWaypoints !== undefined) {
    if (parsed.data.routeWaypoints.trim() === "") {
      nextRouteWaypoints = null;
    } else {
      let decodedWaypoints: unknown = null;
      try {
        decodedWaypoints = JSON.parse(parsed.data.routeWaypoints);
      } catch {
        failAction(isPanelMode, returnTo, "관계선 경로 형식이 올바르지 않습니다.");
      }

      const validatedWaypoints = parseRelationshipRouteWaypoints(decodedWaypoints);
      if (!validatedWaypoints) {
        failAction(isPanelMode, returnTo, "관계선 경로 데이터가 유효하지 않습니다.");
      }

      nextRouteWaypoints = validatedWaypoints;
    }
  }

  const existingRouteWaypoints = parseRelationshipRouteWaypoints(relationship.routeWaypoints);

  if (
    relationship.routeBendOffsetX === routeBendOffsetX &&
    relationship.routeBendOffsetY === routeBendOffsetY &&
    relationship.routeSourceOffsetY === routeSourceOffsetY &&
    relationship.routeTargetOffsetX === routeTargetOffsetX &&
    relationship.routeTargetOffsetY === routeTargetOffsetY &&
    relationship.routeTargetCornerOffsetY === routeTargetCornerOffsetY &&
    areRelationshipRouteWaypointsEqual(existingRouteWaypoints, nextRouteWaypoints)
  ) {
    if (!isPanelMode) {
      redirect(returnTo);
    }

    return;
  }

  await prisma.$transaction(async (tx) => {
    const updatedRelationship = await tx.relationship.update({
      where: {
        id: parsed.data.relationshipId,
      },
      data: {
        routeBendOffsetX,
        routeBendOffsetY,
        routeSourceOffsetY,
        routeTargetOffsetX,
        routeTargetOffsetY,
        routeTargetCornerOffsetY,
        routeWaypoints: nextRouteWaypoints ? (nextRouteWaypoints as Prisma.InputJsonValue) : Prisma.DbNull,
      },
    });

    await tx.diagram.update({
      where: {
        id: relationship.diagramId,
      },
      data: {
        updatedById: user.id,
      },
    });

    const name = relationshipName(relationship);
    await createProjectChangeLog(tx, {
      projectId: parsed.data.projectId,
      actorId: user.id,
      targetType: ProjectChangeTargetType.RELATIONSHIP,
      targetId: parsed.data.relationshipId,
      targetName: name,
      actionType: ProjectChangeActionType.MOVE,
      summary: getHistorySummary({ targetName: name, targetKind: "관계", action: "위치 이동" }),
      before: {
        routeBendOffsetX: relationship.routeBendOffsetX,
        routeBendOffsetY: relationship.routeBendOffsetY,
        routeSourceOffsetY: relationship.routeSourceOffsetY,
        routeTargetOffsetX: relationship.routeTargetOffsetX,
        routeTargetOffsetY: relationship.routeTargetOffsetY,
        routeTargetCornerOffsetY: relationship.routeTargetCornerOffsetY,
        routeWaypoints: existingRouteWaypoints,
      },
      after: {
        routeBendOffsetX: updatedRelationship.routeBendOffsetX,
        routeBendOffsetY: updatedRelationship.routeBendOffsetY,
        routeSourceOffsetY: updatedRelationship.routeSourceOffsetY,
        routeTargetOffsetX: updatedRelationship.routeTargetOffsetX,
        routeTargetOffsetY: updatedRelationship.routeTargetOffsetY,
        routeTargetCornerOffsetY: updatedRelationship.routeTargetCornerOffsetY,
        routeWaypoints: nextRouteWaypoints,
      },
    });
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  if (!isPanelMode) {
    redirect(returnTo);
  }
}

export async function importErdFileAction(formData: FormData) {
  const projectId = formData.get("projectId")?.toString() ?? "";

  try {
    const imported = await importErdFile(formData);
    redirect(appendQuery(`/projects/${imported.projectId}?folderId=${imported.folderId}`, {
      imported: String(imported.importedTableCount),
      importWarning: imported.importWarning,
    }));
  } catch (error) {
    fail(projectId ? `/projects/${projectId}/edit` : "/", error instanceof Error ? error.message : "ERD 파일을 가져올 수 없습니다.");
  }
}

export async function importErdFile(formData: FormData) {
  const parsedResult = importErdFileSchema.safeParse(readForm(formData));
  const failImport = (message: string): never => {
    throw new Error(message);
  };

  const importData = parsedResult.success
    ? parsedResult.data
    : failImport(parsedResult.error.issues[0]?.message ?? "입력값을 확인하세요.");
  const file = readUploadedFile(formData.get("file"));
  const isDdlInput = importData.sourceType === "ddl";

  if (!isDdlInput && !file) {
    throw new Error("가져올 ERD 파일을 선택하세요.");
  }

  if (!isDdlInput && file && file.size === 0) {
    failImport("가져올 ERD 파일을 선택하세요.");
  }

  if (!isDdlInput && file && file.size > MAX_ERD_IMPORT_FILE_SIZE_BYTES) {
    failImport(`가져오기 파일은 최대 ${MAX_ERD_IMPORT_FILE_SIZE_LABEL}까지 지원합니다.`);
  }

  if (isDdlInput && !importData.ddlText?.trim()) {
    failImport("가져올 DDL 문을 입력하세요.");
  }

  const fileName = isDdlInput ? "DDL 직접 입력" : file?.name ?? "";
  const fileContent = isDdlInput ? importData.ddlText ?? "" : file ? await file.text() : "";
  const detectedFormat = isDdlInput ? "ddl" : detectErdExchangeFormat(fileContent, fileName);
  const requestedFormat = normalizeExchangeFormat(importData.format);
  const candidateFormats = Array.from(new Set(
    [
      detectedFormat,
      requestedFormat,
    ].filter(Boolean),
  )) as ErdExchangeFormat[];

  if (candidateFormats.length === 0) {
    failImport("지원 형식은 ERwin XML, CWM XMI, JSON, SQL DDL입니다.");
  }

  const user = await requireUser(`/projects/${importData.projectId}`);
  await requireProjectEditor(importData.projectId, user.id);

  const project = await prisma.project.findUnique({
    where: {
      id: importData.projectId,
    },
    select: {
      dbmsType: true,
    },
  });

  const projectDbmsType = project?.dbmsType ?? failImport("프로젝트를 찾을 수 없습니다.");

  const selection = parseImportSelection(importData.selection, failImport);
  const normalizedDocuments = normalizeImportDocumentsForProjectDbms(
    parseImportDocuments(fileContent, candidateFormats, failImport, {
      dbms: projectDbmsType,
      sourceName: fileName,
    }),
    projectDbmsType,
  );
  const selectedBlockingIssueCount = getImportBlockingIssueCountForSelection(normalizedDocuments, selection);

  if (selectedBlockingIssueCount > 0) {
    failImport("검증 문제가 있는 테이블을 제외하거나 원본 컬럼명을 수정한 뒤 가져오세요.");
  }

  const documents = applyErdImportSelection(normalizedDocuments, selection);

  if (selection && documents.length === 0) {
    failImport("선택한 가져오기 대상이 없습니다.");
  }

  if (documents.some((document) => document.tables.length === 0)) {
    failImport("선택한 가져오기 대상이 없습니다.");
  }

  if (documents.length === 0) {
    failImport("가져오기 파일에서 업무 ERD를 찾을 수 없습니다.");
  }

  const folderNameKeys = documents.map((document) => normalizeNameKey(document.folder.name));
  if (new Set(folderNameKeys).size !== folderNameKeys.length) {
    failImport("가져오기 파일에 중복된 업무명이 있습니다.");
  }

  const duplicateFolder = await prisma.erdFolder.findFirst({
    where: {
      projectId: importData.projectId,
      nameKey: {
        in: folderNameKeys,
      },
    },
    select: {
      name: true,
      id: true,
    },
  });

  if (duplicateFolder) {
    failImport(`같은 프로젝트에 이미 사용 중인 업무명(${duplicateFolder.name})이 있습니다.`);
  }

  documents.forEach((document) => validateImportDocument(document, failImport));

  let skippedRelationshipCount = 0;
  const imported = await prisma.$transaction(
    async (tx) => {
      const importedFolderIds: string[] = [];

      for (const document of documents) {
        let documentSkippedRelationshipCount = 0;
        const folder = await tx.erdFolder.create({
          data: {
            projectId: importData.projectId,
            name: document.folder.name,
            nameKey: normalizeNameKey(document.folder.name),
            description: document.folder.description ?? null,
            createdById: user.id,
            updatedById: user.id,
          },
        });

        const diagram = await tx.diagram.create({
          data: {
            projectId: importData.projectId,
            folderId: folder.id,
            name: document.diagram.name,
            description: document.diagram.description ?? null,
            createdById: user.id,
            updatedById: user.id,
          },
        });

        importedFolderIds.push(folder.id);

        const tableIdByKey = new Map<string, string>();
        const columnIdByKey = new Map<string, string>();
        const tableRows = document.tables.map((table, tableIndex) => {
          const tableId = randomUUID();
          tableIdByKey.set(table.key, tableId);

            return {
              id: tableId,
              projectId: importData.projectId,
              diagramId: diagram.id,
            name: table.name,
            displayName: table.displayName ?? null,
            secondaryName: table.secondaryName ?? null,
            description: table.description ?? null,
            positionX: table.positionX ?? 72 + (tableIndex % 3) * 320,
            positionY: table.positionY ?? 72 + Math.floor(tableIndex / 3) * 240,
          };
        });

        if (tableRows.length > 0) {
          await tx.tableNode.createMany({
            data: tableRows,
          });
        }

        const columnRows = document.tables.flatMap((table) => {
          const tableId = tableIdByKey.get(table.key) ?? failImport(`테이블 ${table.name}의 저장 ID를 찾을 수 없습니다.`);

          return table.columns.map((column, columnIndex) => {
            const columnId = randomUUID();
            columnIdByKey.set(`${table.key}.${column.key}`, columnId);

            return {
              id: columnId,
              projectId: importData.projectId,
              tableId,
              name: column.name,
              displayName: column.displayName ?? null,
              type: column.type,
              length: column.length ?? null,
              precision: column.precision ?? null,
              scale: column.scale ?? null,
              notNull: !column.nullable,
              defaultValue: column.defaultValue ?? null,
              description: column.description ?? null,
              isPrimaryKey: column.isPrimaryKey,
              isUnique: column.isUnique,
              isIndexed: column.isIndexed,
              sortOrder: column.sortOrder ?? columnIndex + 1,
            };
          });
        });

        if (columnRows.length > 0) {
          await tx.columnDefinition.createMany({
            data: columnRows,
          });
        }

        const constraintRows: {
          id: string;
          projectId: string;
          tableId: string;
          type: TableConstraintType;
          name: string;
          nameKey: string;
          nameSource: ConstraintNameSource;
        }[] = [];
        const constraintColumnRows: {
          constraintId: string;
          columnId: string;
          sortOrder: number;
        }[] = [];

        for (const table of document.tables) {
          const tableId = tableIdByKey.get(table.key) ?? failImport(`테이블 ${table.name}의 저장 ID를 찾을 수 없습니다.`);

          for (const constraint of table.constraints) {
            const columnIds = constraint.columnKeys
              .map((columnKey) => columnIdByKey.get(`${table.key}.${columnKey}`))
              .filter((columnId): columnId is string => Boolean(columnId));

            if (columnIds.length !== constraint.columnKeys.length) {
              failImport(`제약조건 ${constraint.name}의 컬럼 참조를 찾을 수 없습니다.`);
            }

            const constraintId = randomUUID();
            constraintRows.push({
              id: constraintId,
              projectId: importData.projectId,
              tableId,
              type: constraint.type,
              name: constraint.name,
              nameKey: normalizeNameKey(constraint.name),
              nameSource: ConstraintNameSource.MANUAL,
            });

            constraintColumnRows.push(
              ...columnIds.map((columnId, index) => ({
                constraintId,
                columnId,
                sortOrder: index + 1,
              })),
            );
          }
        }

        if (constraintRows.length > 0) {
          await tx.tableConstraint.createMany({
            data: constraintRows,
          });
        }

        if (constraintColumnRows.length > 0) {
          await tx.tableConstraintColumn.createMany({
            data: constraintColumnRows,
          });
        }

        const relationshipRows: {
          id: string;
          projectId: string;
          diagramId: string;
          foreignKeyTableId: string;
          foreignKeyColumnId: string;
          referencedTableId: string;
          referencedColumnId: string;
        }[] = [];
        for (const relationship of document.relationships) {
          const foreignKeyTableId = tableIdByKey.get(relationship.foreignKeyTableKey);
          const referencedTableId = tableIdByKey.get(relationship.referencedTableKey);
          const foreignKeyColumnId = columnIdByKey.get(`${relationship.foreignKeyTableKey}.${relationship.foreignKeyColumnKey}`);
          const referencedColumnId = columnIdByKey.get(`${relationship.referencedTableKey}.${relationship.referencedColumnKey}`);

          if (!foreignKeyTableId || !referencedTableId || !foreignKeyColumnId || !referencedColumnId) {
            skippedRelationshipCount += 1;
            documentSkippedRelationshipCount += 1;
            continue;
          }

          relationshipRows.push({
            id: randomUUID(),
            projectId: importData.projectId,
            diagramId: diagram.id,
            foreignKeyTableId,
            foreignKeyColumnId,
            referencedTableId,
            referencedColumnId,
          });
        }

        if (relationshipRows.length > 0) {
          await tx.relationship.createMany({
            data: relationshipRows,
          });
        }

        await createProjectChangeLog(tx, {
          projectId: importData.projectId,
          actorId: user.id,
          targetType: ProjectChangeTargetType.FOLDER,
          targetId: folder.id,
          targetName: folder.name,
          actionType: ProjectChangeActionType.CREATE,
          summary: getHistorySummary({ targetName: folder.name, targetKind: "업무 폴더", action: "가져오기 생성" }),
          after: {
            name: folder.name,
            description: folder.description,
            tables: document.tables.length,
          },
        });

        await createProjectChangeLog(tx, {
          projectId: importData.projectId,
          actorId: user.id,
          targetType: ProjectChangeTargetType.DIAGRAM,
          targetId: diagram.id,
          targetName: diagram.name,
          actionType: ProjectChangeActionType.CREATE,
          summary: getHistorySummary({ targetName: diagram.name, targetKind: "ERD 문서", action: "가져오기" }),
          after: {
            name: diagram.name,
            description: diagram.description,
            tables: document.tables.length,
            relationships: document.relationships.length - documentSkippedRelationshipCount,
          },
        });
      }

      if (!importedFolderIds[0]) {
        failImport("가져온 업무 폴더를 찾을 수 없습니다.");
      }

      return {
        folderId: importedFolderIds[0],
      };
    },
    {
      maxWait: 15_000,
      timeout: 60_000,
    },
  );

  revalidatePath(`/projects/${importData.projectId}`);
  return {
    projectId: importData.projectId,
    folderId: imported.folderId,
    importedTableCount: documents.reduce((total, document) => total + document.tables.length, 0),
    importWarning:
      documents.some((document) => document.dbms !== projectDbmsType)
        ? `파일 DBMS가 프로젝트 DBMS(${projectDbmsType})와 다릅니다.`
        : skippedRelationshipCount > 0
          ? `참조 대상이 누락된 관계 ${skippedRelationshipCount}개를 제외했습니다.`
          : "",
  };
}

export async function addMemberAction(formData: FormData) {
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;
  const projectId = formData.get("projectId")?.toString() ?? "";

  const selectedUserIds = Array.from(
    new Set(
      [
        ...formData.getAll("userId"),
        ...formData.getAll("initialMemberIds"),
        ...formData.getAll("userIds"),
      ]
        .map((userId) => String(userId).trim())
        .filter(Boolean),
    ),
  );

  const parsed = addMemberSchema.safeParse({
    projectId,
    userId: formData.get("userId") ? String(formData.get("userId")) : undefined,
    initialMemberIds: selectedUserIds,
    userIds: selectedUserIds,
    returnTo: returnToFromForm,
  });

  const fallbackRedirectPath = `/projects/${projectId}#members`;
  const redirectPath = returnToFromForm || fallbackRedirectPath;

  if (!parsed.success) {
    fail(redirectPath, parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const memberIds = parsed.data.userId
    ? [...new Set([parsed.data.userId, ...(parsed.data.userIds ?? [])])]
    : parsed.data.userIds ?? [];

  if (memberIds.length === 0) {
    fail(redirectPath, "추가할 멤버를 선택하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectOwner(parsed.data.projectId, user.id);

  const targetUsers = await prisma.user.findMany({
    where: {
      id: {
        in: memberIds,
      },
    },
  });

  if (targetUsers.length !== memberIds.length) {
    fail(redirectPath, "가입된 사용자를 모두 찾을 수 없습니다.");
  }

  const existingMembers = await prisma.projectMember.findMany({
    where: {
      projectId: parsed.data.projectId,
      userId: {
        in: memberIds,
      },
    },
    select: {
      id: true,
      userId: true,
      role: true,
    },
  });

  const ownerMembers = existingMembers.filter((member) => member.role === ProjectRole.OWNER);
  if (ownerMembers.length > 0) {
    fail(redirectPath, "소유자는 멤버 목록에서 변경할 수 없습니다.");
  }

  const existingMemberUserIds = existingMembers.map((member) => member.userId);
  const newMemberIds = memberIds.filter((memberId) => !existingMemberUserIds.includes(memberId));

  if (newMemberIds.length > 0) {
    await prisma.projectMember.createMany({
      data: newMemberIds.map((memberId) => ({
        projectId: parsed.data.projectId,
        userId: memberId,
        role: ProjectRole.EDITOR,
      })),
    });
  }

  if (newMemberIds.length === 0) {
    redirect(redirectPath);
  }

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath(`/projects/${parsed.data.projectId}/edit`);
  redirect(redirectPath);
}

export async function removeMemberAction(formData: FormData) {
  const returnToFromForm = normalizeCallbackUrl(formData.get("returnTo")?.toString()) || undefined;

  const parsed = removeMemberSchema.safeParse({
    ...readForm(formData),
    returnTo: returnToFromForm,
  });

  if (!parsed.success) {
    fail(returnToFromForm ?? "/", parsed.error.issues[0]?.message ?? "입력값을 확인하세요.");
  }

  const user = await requireUser(`/projects/${parsed.data.projectId}`);
  await requireProjectOwner(parsed.data.projectId, user.id);

  const member = await prisma.projectMember.findUnique({
    where: {
      id: parsed.data.memberId,
    },
  });

  if (!member || member.projectId !== parsed.data.projectId) {
    fail(parsed.data.returnTo || `/projects/${parsed.data.projectId}`, "멤버를 찾을 수 없습니다.");
  }

  if (member.role === ProjectRole.OWNER) {
    fail(parsed.data.returnTo || `/projects/${parsed.data.projectId}`, "소유자 제거와 소유권 이전은 MVP에서 지원하지 않습니다.");
  }

  await prisma.projectMember.delete({
    where: {
      id: parsed.data.memberId,
    },
  });

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath(`/projects/${parsed.data.projectId}/edit`);
  redirect(parsed.data.returnTo || `/projects/${parsed.data.projectId}#members`);
}

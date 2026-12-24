import { ConstraintNameSource, DbmsType, Prisma, TableConstraintType } from "@prisma/client";
import { getColumnTypeOptions, isColumnTypeAllowed, type ProjectDbmsType } from "@/lib/dbms/column-types";
import { McpToolError } from "@/server/mcp/guards";

const DEFAULT_CONSTRAINT_PREFIX: Record<TableConstraintType, string> = {
  PRIMARY_KEY: "PK",
  UNIQUE: "UK",
  INDEX: "IDX",
};

/**
 * 프로젝트 내 폴더명·테이블명·컬럼명·제약조건명의 대소문자 무시 중복 비교용 키를 만든다.
 */
export function normalizeNameKey(name: string): string {
  return name.trim().toLocaleLowerCase("ko-KR");
}

/**
 * 컬럼 타입에 따라 length / precision / scale 수치 필드를 프로젝트 기준에 맞춰 정규화한다.
 */
export function resolveColumnTypeMetrics(
  type: string,
  length?: number | null,
  precision?: number | null,
  scale?: number | null,
) {
  const normalizedType = type.trim().toLocaleLowerCase("en-US");

  if (normalizedType === "decimal" || normalizedType === "numeric") {
    return {
      length: null,
      precision: precision ?? length ?? null,
      scale: scale ?? null,
    };
  }

  return {
    length: length ?? null,
    precision: precision ?? null,
    scale: scale ?? null,
  };
}

/**
 * 프로젝트 DBMS 카탈로그에서 허용하는 컬럼 타입인지 검증한다.
 */
export function assertColumnTypeForDbms(dbmsType: DbmsType, type: string): void {
  const projectDbms = dbmsType as ProjectDbmsType;
  if (!isColumnTypeAllowed(projectDbms, type)) {
    const sampleTypes = getColumnTypeOptions(projectDbms)
      .slice(0, 10)
      .map((option) => option.value)
      .join(", ");
    throw new McpToolError(
      `현재 프로젝트 DBMS(${dbmsType})에서 지원하지 않는 컬럼 타입입니다: '${type}'. 허용 예시: ${sampleTypes}`,
      "UNSUPPORTED_COLUMN_TYPE",
    );
  }
}

function buildDefaultConstraintRuleFormat(
  type: TableConstraintType,
  prefix = DEFAULT_CONSTRAINT_PREFIX[type],
  separator = "_",
) {
  if (type === TableConstraintType.INDEX) {
    return [prefix, "${TABLE}", "${N:02d}"].filter(Boolean).join(separator);
  }

  return [prefix, "${TABLE}"].filter(Boolean).join(separator);
}

function fillConstraintRuleFormat(
  format: string,
  tableName: string,
  columnNames: string[],
  separator: string,
  indexNumber: number,
) {
  return format
    .replaceAll("${TABLE}", tableName)
    .replaceAll("${COLUMNS}", columnNames.join(separator))
    .replaceAll("${N:02d}", String(indexNumber).padStart(2, "0"));
}

/**
 * 프로젝트의 PK/UK/INDEX 네이밍 규칙이 누락되지 않았는지 보장한다.
 */
export async function ensureConstraintNamingRulesTx(tx: Prisma.TransactionClient, projectId: string) {
  const existing = await tx.projectConstraintNamingRule.findMany({
    where: { projectId },
    select: { type: true },
  });
  const existingSet = new Set(existing.map((rule) => rule.type));
  const missing = Object.values(TableConstraintType)
    .filter((type) => !existingSet.has(type))
    .map((type) => ({
      projectId,
      type,
      prefix: DEFAULT_CONSTRAINT_PREFIX[type],
      separator: "_",
      format: buildDefaultConstraintRuleFormat(type),
    }));

  if (missing.length > 0) {
    await tx.projectConstraintNamingRule.createMany({
      data: missing,
      skipDuplicates: true,
    });
  }
}

/**
 * 프로젝트 네이밍 규칙에 따라 제약조건 이름을 자동 생성한다.
 */
export async function buildConstraintNameTx(
  tx: Prisma.TransactionClient,
  projectId: string,
  tableId: string,
  tableName: string,
  type: TableConstraintType,
  columnNames: string[],
  constraintId?: string,
): Promise<string> {
  await ensureConstraintNamingRulesTx(tx, projectId);

  const rule = await tx.projectConstraintNamingRule.findUnique({
    where: {
      projectId_type: {
        projectId,
        type,
      },
    },
  });

  const separator = rule?.separator ?? "_";
  const prefix = rule?.prefix ?? DEFAULT_CONSTRAINT_PREFIX[type];
  const format = rule?.format ?? buildDefaultConstraintRuleFormat(type, prefix, separator);

  if (type === TableConstraintType.INDEX) {
    const existingIndexConstraints = await tx.tableConstraint.findMany({
      where: {
        tableId,
        type: TableConstraintType.INDEX,
      },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    const existingOrder = constraintId
      ? existingIndexConstraints.findIndex((item) => item.id === constraintId) + 1
      : 0;
    const nextNumber = existingOrder > 0 ? existingOrder : existingIndexConstraints.length + 1;
    return fillConstraintRuleFormat(format, tableName, [], separator, nextNumber);
  }

  return fillConstraintRuleFormat(
    format,
    tableName,
    type === TableConstraintType.UNIQUE ? columnNames : [],
    separator,
    0,
  );
}

/**
 * TableConstraint 기준으로 ColumnDefinition의 호환 플래그(isPrimaryKey/isUnique/isIndexed)를 동기화한다.
 */
export async function syncColumnConstraintFlagsTx(tx: Prisma.TransactionClient, tableId: string) {
  const [columns, constraints] = await Promise.all([
    tx.columnDefinition.findMany({
      where: { tableId },
      select: { id: true, isPrimaryKey: true, isUnique: true, isIndexed: true },
    }),
    tx.tableConstraint.findMany({
      where: { tableId },
      select: {
        type: true,
        columns: {
          select: { columnId: true },
        },
      },
    }),
  ]);

  const pkColumnIds = new Set<string>();
  const uniqueColumnIds = new Set<string>();
  const indexedColumnIds = new Set<string>();

  for (const constraint of constraints) {
    for (const columnRef of constraint.columns) {
      if (constraint.type === TableConstraintType.PRIMARY_KEY) {
        pkColumnIds.add(columnRef.columnId);
      } else if (constraint.type === TableConstraintType.UNIQUE) {
        uniqueColumnIds.add(columnRef.columnId);
      } else if (constraint.type === TableConstraintType.INDEX) {
        indexedColumnIds.add(columnRef.columnId);
      }
    }
  }

  for (const column of columns) {
    const nextPk = pkColumnIds.has(column.id);
    const nextUnique = uniqueColumnIds.has(column.id);
    const nextIndexed = indexedColumnIds.has(column.id);

    if (
      column.isPrimaryKey !== nextPk ||
      column.isUnique !== nextUnique ||
      column.isIndexed !== nextIndexed
    ) {
      await tx.columnDefinition.update({
        where: { id: column.id },
        data: {
          isPrimaryKey: nextPk,
          isUnique: nextUnique,
          isIndexed: nextIndexed,
          // PK 컬럼은 항상 Not Null로 일관성을 맞춘다.
          ...(nextPk ? { notNull: true } : {}),
        },
      });
    }
  }
}

/**
 * 컬럼 목록의 PK 지정 결과를 해당 테이블의 단일 PRIMARY_KEY 제약조건과 동기화한다.
 */
export async function syncPrimaryKeyFromColumnsTx(
  tx: Prisma.TransactionClient,
  projectId: string,
  tableId: string,
  tableName: string,
  pkColumnIds: string[],
) {
  const existingPk = await tx.tableConstraint.findFirst({
    where: {
      tableId,
      type: TableConstraintType.PRIMARY_KEY,
    },
    select: {
      id: true,
      name: true,
      nameSource: true,
    },
  });

  if (pkColumnIds.length === 0) {
    if (existingPk) {
      await tx.tableConstraint.delete({ where: { id: existingPk.id } });
    }
    await syncColumnConstraintFlagsTx(tx, tableId);
    return;
  }

  const pkColumns = await tx.columnDefinition.findMany({
    where: { id: { in: pkColumnIds }, tableId },
    select: { id: true, name: true },
  });
  const columnNameById = new Map(pkColumns.map((column) => [column.id, column.name]));
  const orderedColumnNames = pkColumnIds.map((id) => columnNameById.get(id) ?? "").filter(Boolean);

  if (existingPk) {
    const nextName =
      existingPk.nameSource === ConstraintNameSource.MANUAL
        ? existingPk.name
        : await buildConstraintNameTx(
            tx,
            projectId,
            tableId,
            tableName,
            TableConstraintType.PRIMARY_KEY,
            orderedColumnNames,
            existingPk.id,
          );

    await tx.tableConstraint.update({
      where: { id: existingPk.id },
      data: {
        name: nextName,
        nameKey: normalizeNameKey(nextName),
      },
    });
    await tx.tableConstraintColumn.deleteMany({ where: { constraintId: existingPk.id } });
    await tx.tableConstraintColumn.createMany({
      data: pkColumnIds.map((columnId, index) => ({
        constraintId: existingPk.id,
        columnId,
        sortOrder: index + 1,
      })),
    });
  } else {
    const autoName = await buildConstraintNameTx(
      tx,
      projectId,
      tableId,
      tableName,
      TableConstraintType.PRIMARY_KEY,
      orderedColumnNames,
    );

    const created = await tx.tableConstraint.create({
      data: {
        projectId,
        tableId,
        type: TableConstraintType.PRIMARY_KEY,
        name: autoName,
        nameKey: normalizeNameKey(autoName),
        nameSource: ConstraintNameSource.AUTO,
      },
      select: { id: true },
    });

    await tx.tableConstraintColumn.createMany({
      data: pkColumnIds.map((columnId, index) => ({
        constraintId: created.id,
        columnId,
        sortOrder: index + 1,
      })),
    });
  }

  await syncColumnConstraintFlagsTx(tx, tableId);
}

/**
 * 업무 폴더에 연결된 단일 ERD 작업 공간(Diagram)을 조회하거나 없으면 생성한다.
 */
export async function ensureFolderDiagramTx(
  tx: Prisma.TransactionClient,
  projectId: string,
  folderId: string,
  userId: string,
) {
  const folder = await tx.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId,
    },
    include: {
      diagrams: {
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
    },
  });

  if (!folder) {
    throw new McpToolError("해당 프로젝트에서 업무 폴더를 찾을 수 없습니다.", "FOLDER_NOT_FOUND");
  }

  const existingDiagram = folder.diagrams[0];
  if (existingDiagram) {
    return { folder, diagram: existingDiagram };
  }

  const diagram = await tx.diagram.create({
    data: {
      projectId,
      folderId: folder.id,
      name: folder.name,
      description: folder.description,
      createdById: userId,
      updatedById: userId,
    },
  });

  return { folder, diagram };
}

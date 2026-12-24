import { randomUUID } from "node:crypto";
import {
  ConstraintNameSource,
  RelationshipType,
  TableConstraintType,
} from "@prisma/client";
import { getDefaultColumnType, type ProjectDbmsType } from "@/lib/dbms/column-types";
import {
  buildErdImportPreview,
  normalizeImportDocumentsForProjectDbms,
  parseDdlExchangeDocuments,
} from "@/lib/erd-file-exchange";
import { prisma } from "@/lib/db/prisma";
import {
  createProjectChangeLog,
  ProjectChangeActionType,
  ProjectChangeTargetType,
} from "@/server/projects/change-history";
import type { AuthenticatedMcpPrincipal } from "@/server/mcp/api-keys";
import {
  assertColumnTypeForDbms,
  buildConstraintNameTx,
  ensureFolderDiagramTx,
  normalizeNameKey,
  resolveColumnTypeMetrics,
  syncColumnConstraintFlagsTx,
  syncPrimaryKeyFromColumnsTx,
} from "@/server/mcp/erd-helpers";
import {
  assertMcpWriteAllowed,
  assertNoOtherUserFolderEditLock,
  formatMcpChangeSummary,
  McpToolError,
  requireMcpProjectAccess,
} from "@/server/mcp/guards";

export type McpColumnInput = {
  columnId?: string;
  name: string;
  displayName?: string | null;
  type: string;
  length?: number | null;
  precision?: number | null;
  scale?: number | null;
  notNull?: boolean;
  defaultValue?: string | null;
  description?: string | null;
  isPrimaryKey?: boolean;
};

/**
 * 프로젝트 안에 새 업무 폴더와 기본 ERD 작업 공간을 생성한다.
 */
export async function mcpCreateFolder(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; name: string; description?: string | null },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);
  const trimmedName = input.name.trim();

  if (!trimmedName) {
    throw new McpToolError("업무 폴더명을 입력하세요.", "INVALID_INPUT");
  }

  const nameKey = normalizeNameKey(trimmedName);
  const duplicated = await prisma.erdFolder.findFirst({
    where: { projectId: project.id, nameKey },
    select: { id: true },
  });

  if (duplicated) {
    throw new McpToolError("같은 프로젝트에 이미 사용 중인 업무 폴더명입니다.", "DUPLICATE_FOLDER_NAME");
  }

  const description = input.description?.trim() || null;

  const created = await prisma.$transaction(async (tx) => {
    const folder = await tx.erdFolder.create({
      data: {
        projectId: project.id,
        name: trimmedName,
        nameKey,
        description,
        createdById: principal.userId,
        updatedById: principal.userId,
      },
    });

    const diagram = await tx.diagram.create({
      data: {
        projectId: project.id,
        folderId: folder.id,
        name: trimmedName,
        description,
        createdById: principal.userId,
        updatedById: principal.userId,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.FOLDER,
      targetId: folder.id,
      targetName: folder.name,
      actionType: ProjectChangeActionType.CREATE,
      summary: formatMcpChangeSummary(`업무 폴더 '${folder.name}' 생성`),
      after: {
        name: folder.name,
        description: folder.description,
      },
    });

    return { folder, diagram };
  });

  return {
    folderId: created.folder.id,
    diagramId: created.diagram.id,
    name: created.folder.name,
    description: created.folder.description,
  };
}

/**
 * 업무 폴더 이름과 설명을 수정하고, 연결된 기본 ERD 표시 정보도 함께 동기화한다.
 */
export async function mcpUpdateFolder(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; folderId: string; name?: string; description?: string | null },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);
  await assertNoOtherUserFolderEditLock(project.id, input.folderId, principal.userId);

  const existing = await prisma.erdFolder.findFirst({
    where: { id: input.folderId, projectId: project.id },
    select: { id: true, name: true, description: true },
  });

  if (!existing) {
    throw new McpToolError("업무 폴더를 찾을 수 없습니다.", "FOLDER_NOT_FOUND");
  }

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  if (!nextName) {
    throw new McpToolError("업무 폴더명을 입력하세요.", "INVALID_INPUT");
  }

  const nextNameKey = normalizeNameKey(nextName);
  const duplicated = await prisma.erdFolder.findFirst({
    where: {
      projectId: project.id,
      nameKey: nextNameKey,
      id: { not: existing.id },
    },
    select: { id: true },
  });

  if (duplicated) {
    throw new McpToolError("같은 프로젝트에 이미 사용 중인 업무 폴더명입니다.", "DUPLICATE_FOLDER_NAME");
  }

  const nextDescription =
    input.description !== undefined ? (input.description?.trim() || null) : existing.description;

  const updated = await prisma.$transaction(async (tx) => {
    const folder = await tx.erdFolder.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        nameKey: nextNameKey,
        description: nextDescription,
        updatedById: principal.userId,
      },
    });

    await tx.diagram.updateMany({
      where: { folderId: existing.id, projectId: project.id },
      data: {
        name: nextName,
        description: nextDescription,
        updatedById: principal.userId,
      },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.FOLDER,
      targetId: folder.id,
      targetName: folder.name,
      actionType: ProjectChangeActionType.UPDATE,
      summary: formatMcpChangeSummary(`업무 폴더 '${folder.name}' 수정`),
      before: { name: existing.name, description: existing.description },
      after: { name: folder.name, description: folder.description },
    });

    return folder;
  });

  return {
    folderId: updated.id,
    name: updated.name,
    description: updated.description,
  };
}

/**
 * 업무 폴더 ERD에 새 테이블과 선택적 초기 컬럼/PK 제약조건을 생성한다.
 */
export async function mcpCreateTable(
  principal: AuthenticatedMcpPrincipal,
  input: {
    projectId: string;
    folderId: string;
    name: string;
    displayName?: string | null;
    secondaryName?: string | null;
    description?: string | null;
    positionX?: number;
    positionY?: number;
    columns?: McpColumnInput[];
  },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);
  await assertNoOtherUserFolderEditLock(project.id, input.folderId, principal.userId);

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new McpToolError("테이블명을 입력하세요.", "INVALID_INPUT");
  }

  const initialColumns = input.columns ?? [];
  const columnNameKeys = new Set<string>();
  for (const column of initialColumns) {
    const colName = column.name.trim();
    if (!colName) {
      throw new McpToolError("컬럼명이 비어 있습니다.", "INVALID_INPUT");
    }
    const key = normalizeNameKey(colName);
    if (columnNameKeys.has(key)) {
      throw new McpToolError(`테이블 내 중복된 컬럼명이 있습니다: '${colName}'`, "DUPLICATE_COLUMN_NAME");
    }
    columnNameKeys.add(key);
    assertColumnTypeForDbms(project.dbmsType, column.type);
  }

  const created = await prisma.$transaction(async (tx) => {
    const { diagram } = await ensureFolderDiagramTx(tx, project.id, input.folderId, principal.userId);
    const existingTables = await tx.tableNode.findMany({
      where: { diagramId: diagram.id },
      select: { id: true, name: true },
    });

    const targetNameKey = normalizeNameKey(trimmedName);
    if (existingTables.some((table) => normalizeNameKey(table.name) === targetNameKey)) {
      throw new McpToolError(`같은 업무 ERD에 이미 존재하는 테이블명입니다: '${trimmedName}'`, "DUPLICATE_TABLE_NAME");
    }

    const tableIndex = existingTables.length;
    const positionX = input.positionX ?? 72 + (tableIndex % 3) * 320;
    const positionY = input.positionY ?? 72 + Math.floor(tableIndex / 3) * 240;

    const table = await tx.tableNode.create({
      data: {
        projectId: project.id,
        diagramId: diagram.id,
        name: trimmedName,
        displayName: input.displayName?.trim() || null,
        secondaryName: input.secondaryName?.trim() || null,
        description: input.description?.trim() || null,
        positionX,
        positionY,
      },
    });

    const createdColumns: Array<{ id: string; name: string; isPrimaryKey: boolean }> = [];
    for (let index = 0; index < initialColumns.length; index += 1) {
      const col = initialColumns[index];
      const metrics = resolveColumnTypeMetrics(col.type, col.length, col.precision, col.scale);
      const isPk = Boolean(col.isPrimaryKey);
      const createdCol = await tx.columnDefinition.create({
        data: {
          projectId: project.id,
          tableId: table.id,
          name: col.name.trim(),
          displayName: col.displayName?.trim() || null,
          type: col.type.trim(),
          length: metrics.length,
          precision: metrics.precision,
          scale: metrics.scale,
          notNull: isPk ? true : Boolean(col.notNull),
          defaultValue: col.defaultValue?.trim() || null,
          description: col.description?.trim() || null,
          isPrimaryKey: isPk,
          sortOrder: index + 1,
        },
        select: { id: true, name: true, isPrimaryKey: true },
      });
      createdColumns.push(createdCol);
    }

    const pkColumnIds = createdColumns.filter((col) => col.isPrimaryKey).map((col) => col.id);
    if (pkColumnIds.length > 0) {
      await syncPrimaryKeyFromColumnsTx(tx, project.id, table.id, table.name, pkColumnIds);
    }

    await tx.diagram.update({
      where: { id: diagram.id },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: table.id,
      targetName: table.name,
      actionType: ProjectChangeActionType.CREATE,
      summary: formatMcpChangeSummary(
        `테이블 '${table.name}' 생성 (컬럼 ${createdColumns.length}개)`,
      ),
      after: {
        name: table.name,
        displayName: table.displayName,
        columns: createdColumns.map((col) => col.name),
      },
    });

    return { table, diagramId: diagram.id, columns: createdColumns };
  });

  return {
    tableId: created.table.id,
    diagramId: created.diagramId,
    name: created.table.name,
    displayName: created.table.displayName,
    columns: created.columns,
  };
}

/**
 * 테이블 기본 정보(이름, 표시명, 보조명, 설명)를 수정한다.
 */
export async function mcpUpdateTable(
  principal: AuthenticatedMcpPrincipal,
  input: {
    projectId: string;
    tableId: string;
    name?: string;
    displayName?: string | null;
    secondaryName?: string | null;
    description?: string | null;
  },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const existing = await prisma.tableNode.findFirst({
    where: { id: input.tableId, projectId: project.id },
    include: {
      diagram: {
        select: { id: true, folderId: true },
      },
    },
  });

  if (!existing) {
    throw new McpToolError("테이블을 찾을 수 없습니다.", "TABLE_NOT_FOUND");
  }

  await assertNoOtherUserFolderEditLock(project.id, existing.diagram.folderId, principal.userId);

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  if (!nextName) {
    throw new McpToolError("테이블명을 입력하세요.", "INVALID_INPUT");
  }

  const siblingTables = await prisma.tableNode.findMany({
    where: {
      diagramId: existing.diagramId,
      id: { not: existing.id },
    },
    select: { name: true },
  });

  if (siblingTables.some((table) => normalizeNameKey(table.name) === normalizeNameKey(nextName))) {
    throw new McpToolError(`같은 업무 ERD에 이미 존재하는 테이블명입니다: '${nextName}'`, "DUPLICATE_TABLE_NAME");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const table = await tx.tableNode.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        displayName: input.displayName !== undefined ? (input.displayName?.trim() || null) : existing.displayName,
        secondaryName:
          input.secondaryName !== undefined ? (input.secondaryName?.trim() || null) : existing.secondaryName,
        description: input.description !== undefined ? (input.description?.trim() || null) : existing.description,
      },
    });

    await tx.diagram.update({
      where: { id: existing.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: table.id,
      targetName: table.name,
      actionType: ProjectChangeActionType.UPDATE,
      summary: formatMcpChangeSummary(`테이블 '${table.name}' 수정`),
      before: {
        name: existing.name,
        displayName: existing.displayName,
        secondaryName: existing.secondaryName,
        description: existing.description,
      },
      after: {
        name: table.name,
        displayName: table.displayName,
        secondaryName: table.secondaryName,
        description: table.description,
      },
    });

    return table;
  });

  return {
    tableId: updated.id,
    name: updated.name,
    displayName: updated.displayName,
    secondaryName: updated.secondaryName,
    description: updated.description,
  };
}

/**
 * 테이블과 하위 컬럼·제약조건·연결된 관계를 트랜잭션으로 삭제한다.
 */
export async function mcpDeleteTable(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; tableId: string },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const existing = await prisma.tableNode.findFirst({
    where: { id: input.tableId, projectId: project.id },
    include: {
      diagram: { select: { id: true, folderId: true } },
      _count: { select: { columns: true, foreignKeys: true, references: true } },
    },
  });

  if (!existing) {
    throw new McpToolError("테이블을 찾을 수 없습니다.", "TABLE_NOT_FOUND");
  }

  await assertNoOtherUserFolderEditLock(project.id, existing.diagram.folderId, principal.userId);

  await prisma.$transaction(async (tx) => {
    await tx.tableNode.delete({ where: { id: existing.id } });

    await tx.diagram.update({
      where: { id: existing.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.TABLE,
      targetId: existing.id,
      targetName: existing.name,
      actionType: ProjectChangeActionType.DELETE,
      summary: formatMcpChangeSummary(`테이블 '${existing.name}' 삭제`),
      before: {
        name: existing.name,
        columnCount: existing._count.columns,
        relationshipCount: existing._count.foreignKeys + existing._count.references,
      },
    });
  });

  return {
    deletedTableId: existing.id,
    deletedTableName: existing.name,
  };
}

/**
 * 테이블에 하나 이상의 컬럼을 추가하거나 기존 컬럼(columnId 또는 대소문자 무시 이름 일치)을 수정한다.
 */
export async function mcpUpsertColumns(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; tableId: string; columns: McpColumnInput[] },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  if (input.columns.length === 0) {
    throw new McpToolError("추가하거나 수정할 컬럼을 1개 이상 입력하세요.", "INVALID_INPUT");
  }

  const table = await prisma.tableNode.findFirst({
    where: { id: input.tableId, projectId: project.id },
    include: {
      diagram: { select: { id: true, folderId: true } },
      columns: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
    },
  });

  if (!table) {
    throw new McpToolError("테이블을 찾을 수 없습니다.", "TABLE_NOT_FOUND");
  }

  await assertNoOtherUserFolderEditLock(project.id, table.diagram.folderId, principal.userId);

  for (const col of input.columns) {
    if (!col.name.trim()) {
      throw new McpToolError("컬럼명이 비어 있습니다.", "INVALID_INPUT");
    }
    assertColumnTypeForDbms(project.dbmsType, col.type);
  }

  const result = await prisma.$transaction(async (tx) => {
    const existingById = new Map(table.columns.map((col) => [col.id, col]));
    const existingByNameKey = new Map(table.columns.map((col) => [normalizeNameKey(col.name), col]));
    let nextSortOrder = table.columns.reduce((max, col) => Math.max(max, col.sortOrder), 0);

    const pkColumnIds = new Set(table.columns.filter((col) => col.isPrimaryKey).map((col) => col.id));
    let pkTouched = false;
    const savedColumns: Array<{ columnId: string; name: string; action: "created" | "updated" }> = [];

    for (const colInput of input.columns) {
      const trimmedName = colInput.name.trim();
      const nameKey = normalizeNameKey(trimmedName);
      const matched =
        (colInput.columnId ? existingById.get(colInput.columnId) : undefined) ??
        existingByNameKey.get(nameKey);

      const metrics = resolveColumnTypeMetrics(
        colInput.type,
        colInput.length,
        colInput.precision,
        colInput.scale,
      );

      if (matched) {
        // 이름 변경 시 다른 컬럼과의 중복 검사
        const conflicting = existingByNameKey.get(nameKey);
        if (conflicting && conflicting.id !== matched.id) {
          throw new McpToolError(`테이블 내 이미 존재하는 컬럼명입니다: '${trimmedName}'`, "DUPLICATE_COLUMN_NAME");
        }

        const nextPk = colInput.isPrimaryKey !== undefined ? colInput.isPrimaryKey : matched.isPrimaryKey;
        if (colInput.isPrimaryKey !== undefined && colInput.isPrimaryKey !== matched.isPrimaryKey) {
          pkTouched = true;
          if (nextPk) {
            pkColumnIds.add(matched.id);
          } else {
            pkColumnIds.delete(matched.id);
          }
        }

        const updated = await tx.columnDefinition.update({
          where: { id: matched.id },
          data: {
            name: trimmedName,
            displayName:
              colInput.displayName !== undefined ? (colInput.displayName?.trim() || null) : matched.displayName,
            type: colInput.type.trim(),
            length: metrics.length,
            precision: metrics.precision,
            scale: metrics.scale,
            notNull: nextPk ? true : colInput.notNull !== undefined ? colInput.notNull : matched.notNull,
            defaultValue:
              colInput.defaultValue !== undefined ? (colInput.defaultValue?.trim() || null) : matched.defaultValue,
            description:
              colInput.description !== undefined ? (colInput.description?.trim() || null) : matched.description,
          },
        });

        existingByNameKey.delete(normalizeNameKey(matched.name));
        existingByNameKey.set(nameKey, updated);
        existingById.set(updated.id, updated);
        savedColumns.push({ columnId: updated.id, name: updated.name, action: "updated" });
      } else {
        nextSortOrder += 1;
        const isPk = Boolean(colInput.isPrimaryKey);
        const created = await tx.columnDefinition.create({
          data: {
            projectId: project.id,
            tableId: table.id,
            name: trimmedName,
            displayName: colInput.displayName?.trim() || null,
            type: colInput.type.trim(),
            length: metrics.length,
            precision: metrics.precision,
            scale: metrics.scale,
            notNull: isPk ? true : Boolean(colInput.notNull),
            defaultValue: colInput.defaultValue?.trim() || null,
            description: colInput.description?.trim() || null,
            isPrimaryKey: isPk,
            sortOrder: nextSortOrder,
          },
        });

        if (isPk) {
          pkTouched = true;
          pkColumnIds.add(created.id);
        }

        existingById.set(created.id, created);
        existingByNameKey.set(nameKey, created);
        savedColumns.push({ columnId: created.id, name: created.name, action: "created" });
      }
    }

    if (pkTouched) {
      await syncPrimaryKeyFromColumnsTx(tx, project.id, table.id, table.name, Array.from(pkColumnIds));
    }

    await tx.diagram.update({
      where: { id: table.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: table.id,
      targetName: table.name,
      actionType: ProjectChangeActionType.UPDATE,
      summary: formatMcpChangeSummary(`테이블 '${table.name}' 컬럼 ${savedColumns.length}개 반영`),
      after: {
        columns: savedColumns,
      },
    });

    return savedColumns;
  });

  return {
    tableId: table.id,
    tableName: table.name,
    columns: result,
  };
}

/**
 * 컬럼과 연결된 관계·포함 제약조건을 함께 정리하며 삭제한다.
 */
export async function mcpDeleteColumn(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; tableId: string; columnId: string },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const column = await prisma.columnDefinition.findFirst({
    where: {
      id: input.columnId,
      tableId: input.tableId,
      projectId: project.id,
    },
    include: {
      table: {
        select: {
          id: true,
          name: true,
          diagramId: true,
          diagram: { select: { folderId: true } },
        },
      },
      constraintColumns: {
        select: { constraintId: true },
      },
    },
  });

  if (!column) {
    throw new McpToolError("삭제할 컬럼을 찾을 수 없습니다.", "COLUMN_NOT_FOUND");
  }

  await assertNoOtherUserFolderEditLock(project.id, column.table.diagram.folderId, principal.userId);

  await prisma.$transaction(async (tx) => {
    // 기존 컬럼 삭제 정책에 맞춰 해당 컬럼이 포함된 제약조건도 함께 삭제한다.
    const affectedConstraintIds = Array.from(new Set(column.constraintColumns.map((item) => item.constraintId)));
    if (affectedConstraintIds.length > 0) {
      await tx.tableConstraint.deleteMany({
        where: { id: { in: affectedConstraintIds } },
      });
    }

    await tx.columnDefinition.delete({ where: { id: column.id } });
    await syncColumnConstraintFlagsTx(tx, column.tableId);

    await tx.diagram.update({
      where: { id: column.table.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.COLUMN,
      targetId: column.id,
      targetName: `${column.table.name}.${column.name}`,
      actionType: ProjectChangeActionType.DELETE,
      summary: formatMcpChangeSummary(`컬럼 '${column.table.name}.${column.name}' 삭제`),
      before: {
        name: column.name,
        type: column.type,
      },
    });
  });

  return {
    deletedColumnId: column.id,
    tableName: column.table.name,
    columnName: column.name,
  };
}

/**
 * 테이블 제약조건(PRIMARY_KEY, UNIQUE, INDEX)을 생성하거나 수정한다.
 */
export async function mcpSaveConstraint(
  principal: AuthenticatedMcpPrincipal,
  input: {
    projectId: string;
    tableId: string;
    constraintId?: string;
    type: TableConstraintType;
    columnIds: string[];
    name?: string | null;
  },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const uniqueColumnIds = Array.from(new Set(input.columnIds.filter(Boolean)));
  if (uniqueColumnIds.length === 0) {
    throw new McpToolError("제약조건에 포함할 컬럼을 1개 이상 선택하세요.", "INVALID_INPUT");
  }

  const table = await prisma.tableNode.findFirst({
    where: { id: input.tableId, projectId: project.id },
    include: {
      diagram: { select: { id: true, folderId: true } },
      columns: { select: { id: true, name: true } },
    },
  });

  if (!table) {
    throw new McpToolError("테이블을 찾을 수 없습니다.", "TABLE_NOT_FOUND");
  }

  await assertNoOtherUserFolderEditLock(project.id, table.diagram.folderId, principal.userId);

  const columnMap = new Map(table.columns.map((col) => [col.id, col.name]));
  const missingColId = uniqueColumnIds.find((id) => !columnMap.has(id));
  if (missingColId) {
    throw new McpToolError(`테이블에 속하지 않는 컬럼 ID입니다: '${missingColId}'`, "COLUMN_NOT_FOUND");
  }

  const orderedColumnNames = uniqueColumnIds.map((id) => columnMap.get(id)!);

  const saved = await prisma.$transaction(async (tx) => {
    let targetConstraintId = input.constraintId;

    // 테이블당 PK는 1개만 허용하므로 기존 PK가 있으면 갱신 대상으로 처리한다.
    if (input.type === TableConstraintType.PRIMARY_KEY && !targetConstraintId) {
      const existingPk = await tx.tableConstraint.findFirst({
        where: { tableId: table.id, type: TableConstraintType.PRIMARY_KEY },
        select: { id: true },
      });
      if (existingPk) {
        targetConstraintId = existingPk.id;
      }
    }

    const customName = input.name?.trim() || null;
    const finalName =
      customName ??
      (await buildConstraintNameTx(
        tx,
        project.id,
        table.id,
        table.name,
        input.type,
        orderedColumnNames,
        targetConstraintId,
      ));
    const nameKey = normalizeNameKey(finalName);

    const duplicated = await tx.tableConstraint.findFirst({
      where: {
        tableId: table.id,
        nameKey,
        ...(targetConstraintId ? { id: { not: targetConstraintId } } : {}),
      },
      select: { id: true },
    });

    if (duplicated) {
      throw new McpToolError(`같은 테이블에 이미 존재하는 제약조건 이름입니다: '${finalName}'`, "DUPLICATE_CONSTRAINT_NAME");
    }

    let constraint;
    if (targetConstraintId) {
      const existing = await tx.tableConstraint.findFirst({
        where: { id: targetConstraintId, tableId: table.id, projectId: project.id },
        select: { id: true },
      });
      if (!existing) {
        throw new McpToolError("수정할 제약조건을 찾을 수 없습니다.", "CONSTRAINT_NOT_FOUND");
      }

      constraint = await tx.tableConstraint.update({
        where: { id: existing.id },
        data: {
          type: input.type,
          name: finalName,
          nameKey,
          nameSource: customName ? ConstraintNameSource.MANUAL : ConstraintNameSource.AUTO,
        },
      });
      await tx.tableConstraintColumn.deleteMany({ where: { constraintId: constraint.id } });
    } else {
      constraint = await tx.tableConstraint.create({
        data: {
          projectId: project.id,
          tableId: table.id,
          type: input.type,
          name: finalName,
          nameKey,
          nameSource: customName ? ConstraintNameSource.MANUAL : ConstraintNameSource.AUTO,
        },
      });
    }

    await tx.tableConstraintColumn.createMany({
      data: uniqueColumnIds.map((columnId, index) => ({
        constraintId: constraint.id,
        columnId,
        sortOrder: index + 1,
      })),
    });

    await syncColumnConstraintFlagsTx(tx, table.id);
    await tx.diagram.update({
      where: { id: table.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.CONSTRAINT,
      targetId: constraint.id,
      targetName: `${table.name}.${constraint.name}`,
      actionType: targetConstraintId ? ProjectChangeActionType.UPDATE : ProjectChangeActionType.CREATE,
      summary: formatMcpChangeSummary(`제약조건 '${constraint.name}' (${constraint.type}) 저장`),
      after: {
        type: constraint.type,
        name: constraint.name,
        columns: orderedColumnNames,
      },
    });

    return constraint;
  });

  return {
    constraintId: saved.id,
    tableId: table.id,
    type: saved.type,
    name: saved.name,
    columns: orderedColumnNames,
  };
}

/**
 * 테이블 제약조건(UNIQUE, INDEX)을 삭제한다. PRIMARY_KEY는 웹 편집기 정책과 동일하게 삭제를 차단한다.
 */
export async function mcpDeleteConstraint(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; tableId: string; constraintId: string },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const constraint = await prisma.tableConstraint.findFirst({
    where: {
      id: input.constraintId,
      tableId: input.tableId,
      projectId: project.id,
    },
    include: {
      table: {
        select: {
          id: true,
          name: true,
          diagramId: true,
          diagram: { select: { folderId: true } },
        },
      },
    },
  });

  if (!constraint) {
    throw new McpToolError("삭제할 제약조건을 찾을 수 없습니다.", "CONSTRAINT_NOT_FOUND");
  }

  if (constraint.type === TableConstraintType.PRIMARY_KEY) {
    throw new McpToolError(
      "PRIMARY_KEY 제약조건은 직접 삭제할 수 없습니다. PK 컬럼 변경이 필요하면 upsert_columns 또는 save_constraint를 사용해 주세요.",
      "PK_DELETE_FORBIDDEN",
    );
  }

  await assertNoOtherUserFolderEditLock(project.id, constraint.table.diagram.folderId, principal.userId);

  await prisma.$transaction(async (tx) => {
    await tx.tableConstraint.delete({ where: { id: constraint.id } });
    await syncColumnConstraintFlagsTx(tx, constraint.tableId);

    await tx.diagram.update({
      where: { id: constraint.table.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.CONSTRAINT,
      targetId: constraint.id,
      targetName: `${constraint.table.name}.${constraint.name}`,
      actionType: ProjectChangeActionType.DELETE,
      summary: formatMcpChangeSummary(`제약조건 '${constraint.name}' 삭제`),
      before: {
        type: constraint.type,
        name: constraint.name,
      },
    });
  });

  return {
    deletedConstraintId: constraint.id,
    name: constraint.name,
  };
}

/**
 * 같은 ERD 작업 공간 안의 두 테이블 사이에 관계(1:1, 1:N, N:M)를 생성한다.
 * - 1:1, 1:N: 자식 테이블에 FK 컬럼이 지정되지 않았으면 자동 생성 가능.
 * - N:M: 조인 테이블과 2개의 FK 컬럼, 복합 PK, 2개의 관계를 트랜잭션으로 자동 생성.
 */
export async function mcpCreateRelationship(
  principal: AuthenticatedMcpPrincipal,
  input: {
    projectId: string;
    relationshipType: RelationshipType;
    referencedTableId: string;
    referencedColumnId?: string;
    foreignKeyTableId: string;
    foreignKeyColumnId?: string;
    autoCreateForeignKeyColumnName?: string;
    joinTableName?: string;
  },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const [referencedTable, foreignKeyTable] = await Promise.all([
    prisma.tableNode.findFirst({
      where: { id: input.referencedTableId, projectId: project.id },
      include: {
        diagram: { select: { id: true, folderId: true } },
        columns: { orderBy: [{ sortOrder: "asc" }] },
      },
    }),
    prisma.tableNode.findFirst({
      where: { id: input.foreignKeyTableId, projectId: project.id },
      include: {
        diagram: { select: { id: true, folderId: true } },
        columns: { orderBy: [{ sortOrder: "asc" }] },
      },
    }),
  ]);

  if (!referencedTable || !foreignKeyTable) {
    throw new McpToolError("관계를 연결할 테이블을 찾을 수 없습니다.", "TABLE_NOT_FOUND");
  }

  if (referencedTable.diagramId !== foreignKeyTable.diagramId) {
    throw new McpToolError("서로 다른 업무 ERD에 속한 테이블 간에는 관계를 생성할 수 없습니다.", "CROSS_DIAGRAM_RELATIONSHIP");
  }

  await assertNoOtherUserFolderEditLock(project.id, referencedTable.diagram.folderId, principal.userId);

  const defaultColumnType = getDefaultColumnType(project.dbmsType as ProjectDbmsType);

  if (input.relationshipType === RelationshipType.MANY_TO_MANY) {
    const leftPk =
      (input.referencedColumnId
        ? referencedTable.columns.find((col) => col.id === input.referencedColumnId)
        : referencedTable.columns.find((col) => col.isPrimaryKey)) ?? referencedTable.columns[0];
    const rightPk =
      (input.foreignKeyColumnId
        ? foreignKeyTable.columns.find((col) => col.id === input.foreignKeyColumnId)
        : foreignKeyTable.columns.find((col) => col.isPrimaryKey)) ?? foreignKeyTable.columns[0];

    if (!leftPk || !rightPk) {
      throw new McpToolError("N:M 관계를 생성하려면 두 테이블 모두 최소 1개 이상의 컬럼(권장: PK)이 필요합니다.", "MISSING_PK_COLUMN");
    }

    const joinName = input.joinTableName?.trim() || `${referencedTable.name}_${foreignKeyTable.name}`;
    const existingTables = await prisma.tableNode.findMany({
      where: { diagramId: referencedTable.diagramId },
      select: { name: true },
    });
    if (existingTables.some((table) => normalizeNameKey(table.name) === normalizeNameKey(joinName))) {
      throw new McpToolError(`조인 테이블명이 이미 존재합니다: '${joinName}'`, "DUPLICATE_TABLE_NAME");
    }

    const leftFkName = `${referencedTable.name}_${leftPk.name}`;
    const rightFkName =
      normalizeNameKey(leftFkName) === normalizeNameKey(`${foreignKeyTable.name}_${rightPk.name}`)
        ? `${foreignKeyTable.name}_${rightPk.name}_2`
        : `${foreignKeyTable.name}_${rightPk.name}`;

    const manyToManyGroupId = randomUUID();

    const created = await prisma.$transaction(async (tx) => {
      const joinTable = await tx.tableNode.create({
        data: {
          projectId: project.id,
          diagramId: referencedTable.diagramId,
          name: joinName,
          positionX: Math.round((referencedTable.positionX + foreignKeyTable.positionX) / 2),
          positionY: Math.round(Math.max(referencedTable.positionY, foreignKeyTable.positionY) + 220),
        },
      });

      const leftFkCol = await tx.columnDefinition.create({
        data: {
          projectId: project.id,
          tableId: joinTable.id,
          name: leftFkName,
          type: leftPk.type || defaultColumnType,
          length: leftPk.length,
          precision: leftPk.precision,
          scale: leftPk.scale,
          notNull: true,
          isPrimaryKey: true,
          sortOrder: 1,
        },
      });

      const rightFkCol = await tx.columnDefinition.create({
        data: {
          projectId: project.id,
          tableId: joinTable.id,
          name: rightFkName,
          type: rightPk.type || defaultColumnType,
          length: rightPk.length,
          precision: rightPk.precision,
          scale: rightPk.scale,
          notNull: true,
          isPrimaryKey: true,
          sortOrder: 2,
        },
      });

      await syncPrimaryKeyFromColumnsTx(tx, project.id, joinTable.id, joinTable.name, [leftFkCol.id, rightFkCol.id]);

      const rel1 = await tx.relationship.create({
        data: {
          projectId: project.id,
          diagramId: referencedTable.diagramId,
          relationshipType: RelationshipType.MANY_TO_MANY,
          manyToManyGroupId,
          foreignKeyTableId: joinTable.id,
          foreignKeyColumnId: leftFkCol.id,
          referencedTableId: referencedTable.id,
          referencedColumnId: leftPk.id,
        },
      });

      const rel2 = await tx.relationship.create({
        data: {
          projectId: project.id,
          diagramId: referencedTable.diagramId,
          relationshipType: RelationshipType.MANY_TO_MANY,
          manyToManyGroupId,
          foreignKeyTableId: joinTable.id,
          foreignKeyColumnId: rightFkCol.id,
          referencedTableId: foreignKeyTable.id,
          referencedColumnId: rightPk.id,
        },
      });

      await tx.diagram.update({
        where: { id: referencedTable.diagramId },
        data: { updatedById: principal.userId },
      });

      await createProjectChangeLog(tx, {
        projectId: project.id,
        actorId: principal.userId,
        targetType: ProjectChangeTargetType.RELATIONSHIP,
        targetId: rel1.id,
        targetName: `${referencedTable.name} <-> ${foreignKeyTable.name}`,
        actionType: ProjectChangeActionType.CREATE,
        summary: formatMcpChangeSummary(`N:M 관계 및 조인 테이블 '${joinTable.name}' 생성`),
        after: {
          joinTable: joinTable.name,
          relationships: [rel1.id, rel2.id],
        },
      });

      return { joinTable, relationships: [rel1, rel2] };
    });

    return {
      relationshipType: RelationshipType.MANY_TO_MANY,
      joinTableId: created.joinTable.id,
      joinTableName: created.joinTable.name,
      relationshipIds: created.relationships.map((rel) => rel.id),
    };
  }

  // 1:1 또는 1:N 관계 처리
  const referencedCol =
    (input.referencedColumnId
      ? referencedTable.columns.find((col) => col.id === input.referencedColumnId)
      : referencedTable.columns.find((col) => col.isPrimaryKey)) ?? null;

  if (!referencedCol) {
    throw new McpToolError(
      `부모 테이블 '${referencedTable.name}'에서 참조할 PK 컬럼을 찾을 수 없습니다. referencedColumnId를 명시하거나 PK 컬럼을 먼저 지정해 주세요.`,
      "MISSING_REFERENCED_COLUMN",
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    let fkColumn = input.foreignKeyColumnId
      ? foreignKeyTable.columns.find((col) => col.id === input.foreignKeyColumnId) ?? null
      : null;

    if (!fkColumn) {
      const candidateName =
        input.autoCreateForeignKeyColumnName?.trim() || `${referencedTable.name}_${referencedCol.name}`;
      const existingByName = foreignKeyTable.columns.find(
        (col) => normalizeNameKey(col.name) === normalizeNameKey(candidateName),
      );

      if (existingByName) {
        fkColumn = existingByName;
      } else {
        const nextSortOrder = foreignKeyTable.columns.reduce((max, col) => Math.max(max, col.sortOrder), 0) + 1;
        fkColumn = await tx.columnDefinition.create({
          data: {
            projectId: project.id,
            tableId: foreignKeyTable.id,
            name: candidateName,
            type: referencedCol.type || defaultColumnType,
            length: referencedCol.length,
            precision: referencedCol.precision,
            scale: referencedCol.scale,
            notNull: false,
            sortOrder: nextSortOrder,
          },
        });
      }
    }

    const duplicated = await tx.relationship.findFirst({
      where: {
        diagramId: referencedTable.diagramId,
        foreignKeyColumnId: fkColumn.id,
        referencedColumnId: referencedCol.id,
      },
      select: { id: true },
    });

    if (duplicated) {
      throw new McpToolError("같은 컬럼 조합의 관계가 이미 존재합니다.", "DUPLICATE_RELATIONSHIP");
    }

    const relationship = await tx.relationship.create({
      data: {
        projectId: project.id,
        diagramId: referencedTable.diagramId,
        relationshipType: input.relationshipType,
        foreignKeyTableId: foreignKeyTable.id,
        foreignKeyColumnId: fkColumn.id,
        referencedTableId: referencedTable.id,
        referencedColumnId: referencedCol.id,
      },
    });

    await tx.diagram.update({
      where: { id: referencedTable.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.RELATIONSHIP,
      targetId: relationship.id,
      targetName: `${foreignKeyTable.name}.${fkColumn.name} -> ${referencedTable.name}.${referencedCol.name}`,
      actionType: ProjectChangeActionType.CREATE,
      summary: formatMcpChangeSummary(
        `관계 생성 (${foreignKeyTable.name}.${fkColumn.name} -> ${referencedTable.name}.${referencedCol.name})`,
      ),
      after: {
        relationshipType: relationship.relationshipType,
        foreignKey: `${foreignKeyTable.name}.${fkColumn.name}`,
        referenced: `${referencedTable.name}.${referencedCol.name}`,
      },
    });

    return { relationship, fkColumn };
  });

  return {
    relationshipId: created.relationship.id,
    relationshipType: created.relationship.relationshipType,
    foreignKeyTableId: foreignKeyTable.id,
    foreignKeyColumnId: created.fkColumn.id,
    foreignKeyColumnName: created.fkColumn.name,
    referencedTableId: referencedTable.id,
    referencedColumnId: referencedCol.id,
  };
}

/**
 * 관계를 삭제한다.
 */
export async function mcpDeleteRelationship(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; relationshipId: string },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const relationship = await prisma.relationship.findFirst({
    where: { id: input.relationshipId, projectId: project.id },
    include: {
      diagram: { select: { id: true, folderId: true } },
      foreignKeyTable: { select: { name: true } },
      foreignKeyColumn: { select: { name: true } },
      referencedTable: { select: { name: true } },
      referencedColumn: { select: { name: true } },
    },
  });

  if (!relationship) {
    throw new McpToolError("삭제할 관계를 찾을 수 없습니다.", "RELATIONSHIP_NOT_FOUND");
  }

  await assertNoOtherUserFolderEditLock(project.id, relationship.diagram.folderId, principal.userId);

  const label = `${relationship.foreignKeyTable.name}.${relationship.foreignKeyColumn.name} -> ${relationship.referencedTable.name}.${relationship.referencedColumn.name}`;

  await prisma.$transaction(async (tx) => {
    await tx.relationship.delete({ where: { id: relationship.id } });
    await tx.diagram.update({
      where: { id: relationship.diagramId },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.RELATIONSHIP,
      targetId: relationship.id,
      targetName: label,
      actionType: ProjectChangeActionType.DELETE,
      summary: formatMcpChangeSummary(`관계 삭제 (${label})`),
      before: {
        relationshipType: relationship.relationshipType,
        label,
      },
    });
  });

  return {
    deletedRelationshipId: relationship.id,
    label,
  };
}

/**
 * 업무 폴더 ERD의 모든 테이블 좌표를 그리드 형태로 자동 정렬한다.
 */
export async function mcpArrangeDiagram(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; folderId: string },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);
  await assertNoOtherUserFolderEditLock(project.id, input.folderId, principal.userId);

  const arranged = await prisma.$transaction(async (tx) => {
    const { diagram } = await ensureFolderDiagramTx(tx, project.id, input.folderId, principal.userId);
    const tables = await tx.tableNode.findMany({
      where: { projectId: project.id, diagramId: diagram.id },
      orderBy: [{ name: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true },
    });

    await Promise.all(
      tables.map((table, index) =>
        tx.tableNode.update({
          where: { id: table.id },
          data: {
            positionX: 72 + (index % 3) * 360,
            positionY: 72 + Math.floor(index / 3) * 260,
          },
        }),
      ),
    );

    await tx.diagram.update({
      where: { id: diagram.id },
      data: { updatedById: principal.userId },
    });

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.DIAGRAM,
      targetId: diagram.id,
      targetName: "ERD 캔버스",
      actionType: ProjectChangeActionType.REORDER,
      summary: formatMcpChangeSummary(`${tables.length}개 테이블 자동 정렬`),
      after: {
        tables: tables.map((table) => table.name),
      },
    });

    return { diagramId: diagram.id, tableCount: tables.length };
  });

  return arranged;
}

/**
 * SQL DDL 문자열을 파싱해 프로젝트에 새 업무 폴더와 ERD(테이블·컬럼·제약조건·관계)를 일괄 생성한다.
 */
export async function mcpImportDdl(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; folderName: string; ddlText: string; description?: string | null },
) {
  assertMcpWriteAllowed(principal);
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const folderName = input.folderName.trim();
  const ddlText = input.ddlText.trim();

  if (!folderName) {
    throw new McpToolError("새로 생성할 업무 폴더명을 입력하세요.", "INVALID_INPUT");
  }
  if (!ddlText) {
    throw new McpToolError("가져올 SQL DDL 문장을 입력하세요.", "INVALID_INPUT");
  }

  const folderNameKey = normalizeNameKey(folderName);
  const existingFolder = await prisma.erdFolder.findFirst({
    where: { projectId: project.id, nameKey: folderNameKey },
    select: { name: true },
  });
  if (existingFolder) {
    throw new McpToolError(`같은 프로젝트에 이미 사용 중인 업무 폴더명입니다: '${existingFolder.name}'`, "DUPLICATE_FOLDER_NAME");
  }

  const parsedDocs = parseDdlExchangeDocuments(ddlText, {
    dbms: project.dbmsType,
    sourceName: folderName,
  });
  const normalizedDocs = normalizeImportDocumentsForProjectDbms(parsedDocs, project.dbmsType);
  const preview = buildErdImportPreview(normalizedDocs, {
    fileName: `${folderName}.sql`,
    format: "ddl",
    projectDbms: project.dbmsType,
  });

  if (preview.blockingIssueCount > 0) {
    const issueMessages = preview.issues
      .filter((issue) => issue.severity === "blocking")
      .slice(0, 5)
      .map((issue) => `${issue.tableName}.${issue.columnName} 중복 컬럼`)
      .join(" / ");
    throw new McpToolError(`DDL 검증 오류가 있습니다: ${issueMessages}`, "DDL_VALIDATION_ERROR");
  }

  const document = normalizedDocs[0];
  if (!document || document.tables.length === 0) {
    throw new McpToolError("DDL에서 생성할 테이블을 찾지 못했습니다.", "DDL_EMPTY");
  }

  const imported = await prisma.$transaction(async (tx) => {
    const folder = await tx.erdFolder.create({
      data: {
        projectId: project.id,
        name: folderName,
        nameKey: folderNameKey,
        description: input.description?.trim() || document.folder.description || null,
        createdById: principal.userId,
        updatedById: principal.userId,
      },
    });

    const diagram = await tx.diagram.create({
      data: {
        projectId: project.id,
        folderId: folder.id,
        name: folderName,
        description: input.description?.trim() || document.diagram.description || null,
        createdById: principal.userId,
        updatedById: principal.userId,
      },
    });

    const tableIdByKey = new Map<string, string>();
    const columnIdByKey = new Map<string, string>();

    const tableRows = document.tables.map((table, index) => {
      const id = randomUUID();
      tableIdByKey.set(table.key, id);
      return {
        id,
        projectId: project.id,
        diagramId: diagram.id,
        name: table.name,
        displayName: table.displayName ?? null,
        secondaryName: table.secondaryName ?? null,
        description: table.description ?? null,
        positionX: table.positionX ?? 72 + (index % 3) * 360,
        positionY: table.positionY ?? 72 + Math.floor(index / 3) * 260,
      };
    });

    await tx.tableNode.createMany({ data: tableRows });

    const columnRows = document.tables.flatMap((table) => {
      const tableId = tableIdByKey.get(table.key)!;
      return table.columns.map((column, index) => {
        const id = randomUUID();
        columnIdByKey.set(`${table.key}.${column.key}`, id);
        return {
          id,
          projectId: project.id,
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
          sortOrder: column.sortOrder ?? index + 1,
        };
      });
    });

    if (columnRows.length > 0) {
      await tx.columnDefinition.createMany({ data: columnRows });
    }

    let constraintCount = 0;
    for (const table of document.tables) {
      const tableId = tableIdByKey.get(table.key)!;
      for (const constraint of table.constraints) {
        const resolvedColumnIds = constraint.columnKeys
          .map((columnKey) => columnIdByKey.get(`${table.key}.${columnKey}`))
          .filter((id): id is string => Boolean(id));
        if (resolvedColumnIds.length === 0) {
          continue;
        }

        const constraintName =
          constraint.name?.trim() ||
          (await buildConstraintNameTx(
            tx,
            project.id,
            tableId,
            table.name,
            constraint.type as TableConstraintType,
            constraint.columnKeys,
          ));

        const createdConstraint = await tx.tableConstraint.create({
          data: {
            projectId: project.id,
            tableId,
            type: constraint.type as TableConstraintType,
            name: constraintName,
            nameKey: normalizeNameKey(constraintName),
            nameSource: constraint.name ? ConstraintNameSource.MANUAL : ConstraintNameSource.AUTO,
          },
          select: { id: true },
        });

        await tx.tableConstraintColumn.createMany({
          data: resolvedColumnIds.map((columnId, index) => ({
            constraintId: createdConstraint.id,
            columnId,
            sortOrder: index + 1,
          })),
        });
        constraintCount += 1;
      }

      await syncColumnConstraintFlagsTx(tx, tableId);
    }

    const seenRelationshipPairs = new Set<string>();
    const relationshipRows = document.relationships.flatMap((rel) => {
      const fkTableId = tableIdByKey.get(rel.foreignKeyTableKey);
      const fkColId = columnIdByKey.get(`${rel.foreignKeyTableKey}.${rel.foreignKeyColumnKey}`);
      const refTableId = tableIdByKey.get(rel.referencedTableKey);
      const refColId = columnIdByKey.get(`${rel.referencedTableKey}.${rel.referencedColumnKey}`);

      if (!fkTableId || !fkColId || !refTableId || !refColId) {
        return [];
      }

      const pairKey = `${fkColId}:${refColId}`;
      if (seenRelationshipPairs.has(pairKey)) {
        return [];
      }
      seenRelationshipPairs.add(pairKey);

      return [
        {
          projectId: project.id,
          diagramId: diagram.id,
          relationshipType: RelationshipType.MANY_TO_ONE,
          foreignKeyTableId: fkTableId,
          foreignKeyColumnId: fkColId,
          referencedTableId: refTableId,
          referencedColumnId: refColId,
        },
      ];
    });

    if (relationshipRows.length > 0) {
      await tx.relationship.createMany({ data: relationshipRows });
    }

    await createProjectChangeLog(tx, {
      projectId: project.id,
      actorId: principal.userId,
      targetType: ProjectChangeTargetType.FOLDER,
      targetId: folder.id,
      targetName: folder.name,
      actionType: ProjectChangeActionType.CREATE,
      summary: formatMcpChangeSummary(
        `SQL DDL 가져오기로 업무 폴더 '${folder.name}' 생성 (테이블 ${tableRows.length}개, 관계 ${relationshipRows.length}개)`,
      ),
      after: {
        folderName: folder.name,
        tableCount: tableRows.length,
        columnCount: columnRows.length,
        constraintCount,
        relationshipCount: relationshipRows.length,
      },
    });

    return {
      folderId: folder.id,
      diagramId: diagram.id,
      folderName: folder.name,
      tableCount: tableRows.length,
      columnCount: columnRows.length,
      constraintCount,
      relationshipCount: relationshipRows.length,
    };
  });

  return imported;
}

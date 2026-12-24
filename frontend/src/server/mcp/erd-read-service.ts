import { prisma } from "@/lib/db/prisma";
import { getColumnTypeOptions, type ProjectDbmsType } from "@/lib/dbms/column-types";
import { buildFolderExchangeDocument, loadFolderForExport } from "@/server/projects/erd-export";
import type { AuthenticatedMcpPrincipal } from "@/server/mcp/api-keys";
import { getActiveFolderEditLock, McpToolError, requireMcpProjectAccess } from "@/server/mcp/guards";

/**
 * 키 소유 계정이 OWNER 또는 EDITOR 권한으로 접근 가능한 모든 활성 프로젝트 목록을 반환한다.
 */
export async function mcpListProjects(principal: AuthenticatedMcpPrincipal) {
  const memberships = await prisma.projectMember.findMany({
    where: {
      userId: principal.userId,
      project: {
        deletedAt: null,
      },
    },
    orderBy: {
      project: {
        updatedAt: "desc",
      },
    },
    select: {
      role: true,
      project: {
        select: {
          id: true,
          name: true,
          description: true,
          dbmsType: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              folders: true,
              members: true,
            },
          },
        },
      },
    },
  });

  return {
    account: {
      loginId: principal.userLoginId,
      name: principal.userName,
      keyScope: principal.scope,
    },
    projects: memberships.map((membership) => ({
      projectId: membership.project.id,
      name: membership.project.name,
      description: membership.project.description,
      dbmsType: membership.project.dbmsType,
      role: membership.role,
      folderCount: membership.project._count.folders,
      memberCount: membership.project._count.members,
      updatedAt: membership.project.updatedAt.toISOString(),
    })),
  };
}

/**
 * 프로젝트 상세 정보(DBMS, 허용 컬럼 타입 후보, 제약조건 네이밍 규칙, 업무 폴더 목록)를 조회한다.
 */
export async function mcpGetProject(principal: AuthenticatedMcpPrincipal, input: { projectId: string }) {
  const { project, role } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const [folders, namingRules] = await Promise.all([
    prisma.erdFolder.findMany({
      where: { projectId: project.id },
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        updatedAt: true,
        diagrams: {
          orderBy: { updatedAt: "desc" },
          take: 1,
          select: {
            id: true,
            name: true,
            updatedAt: true,
            _count: {
              select: {
                tables: true,
                relationships: true,
              },
            },
          },
        },
      },
    }),
    prisma.projectConstraintNamingRule.findMany({
      where: { projectId: project.id },
      select: {
        type: true,
        prefix: true,
        separator: true,
        format: true,
      },
    }),
  ]);

  return {
    project: {
      projectId: project.id,
      name: project.name,
      description: project.description,
      dbmsType: project.dbmsType,
      role,
    },
    supportedColumnTypes: getColumnTypeOptions(project.dbmsType as ProjectDbmsType).map((option) => option.value),
    constraintNamingRules: namingRules,
    folders: folders.map((folder) => {
      const diagram = folder.diagrams[0];
      return {
        folderId: folder.id,
        name: folder.name,
        description: folder.description,
        diagramId: diagram?.id ?? null,
        tableCount: diagram?._count.tables ?? 0,
        relationshipCount: diagram?._count.relationships ?? 0,
        updatedAt: (diagram?.updatedAt ?? folder.updatedAt).toISOString(),
      };
    }),
  };
}

/**
 * 특정 업무 폴더의 전체 ERD 구조(테이블, 컬럼, 제약조건, 관계)와 현재 편집 잠금 상태를 조회한다.
 */
export async function mcpGetFolderErd(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; folderId: string },
) {
  const { project } = await requireMcpProjectAccess(input.projectId, principal.userId);

  const [folder, editLock] = await Promise.all([
    prisma.erdFolder.findFirst({
      where: {
        id: input.folderId,
        projectId: project.id,
      },
      include: {
        diagrams: {
          orderBy: { updatedAt: "desc" },
          take: 1,
          include: {
            tables: {
              orderBy: [{ name: "asc" }, { createdAt: "asc" }],
              include: {
                columns: {
                  orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
                },
                constraints: {
                  orderBy: { createdAt: "asc" },
                  include: {
                    columns: {
                      orderBy: { sortOrder: "asc" },
                      include: {
                        column: {
                          select: { id: true, name: true },
                        },
                      },
                    },
                  },
                },
              },
            },
            relationships: {
              orderBy: { createdAt: "asc" },
              include: {
                foreignKeyTable: { select: { id: true, name: true } },
                foreignKeyColumn: { select: { id: true, name: true } },
                referencedTable: { select: { id: true, name: true } },
                referencedColumn: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    }),
    getActiveFolderEditLock(project.id, input.folderId, principal.userId),
  ]);

  if (!folder) {
    throw new McpToolError("해당 프로젝트에서 업무 폴더를 찾을 수 없습니다.", "FOLDER_NOT_FOUND");
  }

  const diagram = folder.diagrams[0] ?? null;

  return {
    project: {
      projectId: project.id,
      name: project.name,
      dbmsType: project.dbmsType,
    },
    folder: {
      folderId: folder.id,
      name: folder.name,
      description: folder.description,
    },
    editLock,
    diagram: diagram
      ? {
          diagramId: diagram.id,
          name: diagram.name,
          updatedAt: diagram.updatedAt.toISOString(),
          tables: diagram.tables.map((table) => ({
            tableId: table.id,
            name: table.name,
            displayName: table.displayName,
            secondaryName: table.secondaryName,
            description: table.description,
            position: { x: table.positionX, y: table.positionY },
            columns: table.columns.map((column) => ({
              columnId: column.id,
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
            })),
            constraints: table.constraints.map((constraint) => ({
              constraintId: constraint.id,
              type: constraint.type,
              name: constraint.name,
              nameSource: constraint.nameSource,
              columns: constraint.columns.map((col) => ({
                columnId: col.columnId,
                name: col.column.name,
                sortOrder: col.sortOrder,
              })),
            })),
          })),
          relationships: diagram.relationships.map((rel) => ({
            relationshipId: rel.id,
            relationshipType: rel.relationshipType,
            manyToManyGroupId: rel.manyToManyGroupId,
            foreignKeyTableId: rel.foreignKeyTableId,
            foreignKeyTableName: rel.foreignKeyTable.name,
            foreignKeyColumnId: rel.foreignKeyColumnId,
            foreignKeyColumnName: rel.foreignKeyColumn.name,
            referencedTableId: rel.referencedTableId,
            referencedTableName: rel.referencedTable.name,
            referencedColumnId: rel.referencedColumnId,
            referencedColumnName: rel.referencedColumn.name,
          })),
        }
      : null,
  };
}

/**
 * 프로젝트 전체 업무 폴더에서 테이블명·표시명·컬럼명 기준으로 검색한다.
 */
export async function mcpSearchErd(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; query: string; limit?: number },
) {
  await requireMcpProjectAccess(input.projectId, principal.userId);
  const keyword = input.query.trim();
  const limit = Math.min(Math.max(input.limit ?? 30, 1), 100);

  if (!keyword) {
    throw new McpToolError("검색어를 입력하세요.", "INVALID_QUERY");
  }

  const [tables, columns] = await Promise.all([
    prisma.tableNode.findMany({
      where: {
        projectId: input.projectId,
        OR: [
          { name: { contains: keyword, mode: "insensitive" } },
          { displayName: { contains: keyword, mode: "insensitive" } },
          { secondaryName: { contains: keyword, mode: "insensitive" } },
          { description: { contains: keyword, mode: "insensitive" } },
        ],
      },
      take: limit,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        displayName: true,
        description: true,
        diagram: {
          select: {
            id: true,
            folderId: true,
            folder: {
              select: { name: true },
            },
          },
        },
      },
    }),
    prisma.columnDefinition.findMany({
      where: {
        projectId: input.projectId,
        OR: [
          { name: { contains: keyword, mode: "insensitive" } },
          { displayName: { contains: keyword, mode: "insensitive" } },
          { description: { contains: keyword, mode: "insensitive" } },
        ],
      },
      take: limit,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        displayName: true,
        type: true,
        isPrimaryKey: true,
        notNull: true,
        table: {
          select: {
            id: true,
            name: true,
            diagram: {
              select: {
                folderId: true,
                folder: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    query: keyword,
    tables: tables.map((table) => ({
      tableId: table.id,
      name: table.name,
      displayName: table.displayName,
      description: table.description,
      folderId: table.diagram.folderId,
      folderName: table.diagram.folder.name,
    })),
    columns: columns.map((column) => ({
      columnId: column.id,
      name: column.name,
      displayName: column.displayName,
      type: column.type,
      isPrimaryKey: column.isPrimaryKey,
      notNull: column.notNull,
      tableId: column.table.id,
      tableName: column.table.name,
      folderId: column.table.diagram.folderId,
      folderName: column.table.diagram.folder.name,
    })),
  };
}

function formatColumnTypeForSql(column: {
  type: string;
  length: number | null;
  precision: number | null;
  scale: number | null;
}) {
  if (column.precision !== null) {
    return column.scale !== null
      ? `${column.type}(${column.precision}, ${column.scale})`
      : `${column.type}(${column.precision})`;
  }
  if (column.length !== null) {
    return `${column.type}(${column.length})`;
  }
  return column.type;
}

/**
 * 특정 업무 폴더의 ERD를 JSON 교환 모델 또는 CREATE TABLE 기반 SQL 요약으로 내보낸다.
 */
export async function mcpExportFolderDdl(
  principal: AuthenticatedMcpPrincipal,
  input: { projectId: string; folderId: string; format?: "sql" | "json" },
) {
  await requireMcpProjectAccess(input.projectId, principal.userId);
  const folder = await loadFolderForExport(input.projectId, input.folderId);

  if (!folder) {
    throw new McpToolError("해당 프로젝트에서 업무 폴더를 찾을 수 없습니다.", "FOLDER_NOT_FOUND");
  }

  const diagram = folder.diagrams[0];

  if (input.format === "json") {
    if (!diagram) {
      return {
        format: "json" as const,
        document: null,
      };
    }

    const exchangeDocument = buildFolderExchangeDocument(folder, diagram);
    return {
      format: "json" as const,
      document: exchangeDocument,
    };
  }

  if (!diagram) {
    return {
      format: "sql" as const,
      dbmsType: folder.project.dbmsType,
      ddl: "-- 테이블이 없는 업무 폴더입니다.",
    };
  }

  const statements: string[] = [];
  for (const table of diagram.tables) {
    const columnLines = table.columns.map((column) => {
      const parts = [`  ${column.name} ${formatColumnTypeForSql(column)}`];
      if (column.notNull) {
        parts.push("NOT NULL");
      }
      if (column.defaultValue) {
        parts.push(`DEFAULT ${column.defaultValue}`);
      }
      return parts.join(" ");
    });

    const constraintLines: string[] = [];
    const indexStatements: string[] = [];

    for (const constraint of table.constraints) {
      const colList = constraint.columns.map((item) => item.column.name).join(", ");
      if (!colList) {
        continue;
      }

      if (constraint.type === "PRIMARY_KEY") {
        constraintLines.push(`  CONSTRAINT ${constraint.name} PRIMARY KEY (${colList})`);
      } else if (constraint.type === "UNIQUE") {
        constraintLines.push(`  CONSTRAINT ${constraint.name} UNIQUE (${colList})`);
      } else if (constraint.type === "INDEX") {
        indexStatements.push(`CREATE INDEX ${constraint.name} ON ${table.name} (${colList});`);
      }
    }

    const bodyLines = [...columnLines, ...constraintLines];
    statements.push(`CREATE TABLE ${table.name} (\n${bodyLines.join(",\n")}\n);`);
    statements.push(...indexStatements);
  }

  const tableNameById = new Map(diagram.tables.map((table) => [table.id, table.name]));
  const columnNameById = new Map(
    diagram.tables.flatMap((table) => table.columns.map((column) => [column.id, column.name] as const)),
  );

  for (const rel of diagram.relationships) {
    const fkTable = tableNameById.get(rel.foreignKeyTableId);
    const fkCol = columnNameById.get(rel.foreignKeyColumnId);
    const refTable = tableNameById.get(rel.referencedTableId);
    const refCol = columnNameById.get(rel.referencedColumnId);

    if (fkTable && fkCol && refTable && refCol) {
      statements.push(
        `ALTER TABLE ${fkTable} ADD CONSTRAINT FK_${fkTable}_${fkCol} FOREIGN KEY (${fkCol}) REFERENCES ${refTable} (${refCol});`,
      );
    }
  }

  return {
    format: "sql" as const,
    dbmsType: folder.project.dbmsType,
    folderName: folder.name,
    ddl: statements.join("\n\n"),
  };
}

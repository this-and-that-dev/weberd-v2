import { prisma } from "@/lib/db/prisma";
import type { ErdExchangeDocument } from "@/lib/erd-file-exchange";

type ExportProject = NonNullable<Awaited<ReturnType<typeof loadProjectForExport>>>;
type ExportFolder = NonNullable<Awaited<ReturnType<typeof loadFolderForExport>>>;
type ExportDiagram = ExportFolder["diagrams"][number];

export function loadProjectForExport(projectId: string) {
  return prisma.project.findUnique({
    where: {
      id: projectId,
    },
    include: {
      folders: {
        orderBy: {
          name: "asc",
        },
        include: {
          diagrams: {
            orderBy: {
              updatedAt: "desc",
            },
            take: 1,
            include: {
              tables: {
                orderBy: {
                  name: "asc",
                },
                include: {
                  columns: {
                    orderBy: [
                      {
                        sortOrder: "asc",
                      },
                      {
                        createdAt: "asc",
                      },
                    ],
                  },
                  constraints: {
                    orderBy: {
                      createdAt: "asc",
                    },
                    include: {
                      columns: {
                        orderBy: {
                          sortOrder: "asc",
                        },
                        include: {
                          column: true,
                        },
                      },
                    },
                  },
                },
              },
              relationships: {
                orderBy: {
                  createdAt: "asc",
                },
              },
            },
          },
        },
      },
    },
  });
}

export function loadFolderForExport(projectId: string, folderId: string) {
  return prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId,
    },
    include: {
      project: {
        select: {
          dbmsType: true,
        },
      },
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        take: 1,
        include: {
          tables: {
            orderBy: {
              name: "asc",
            },
            include: {
              columns: {
                orderBy: [
                  {
                    sortOrder: "asc",
                  },
                  {
                    createdAt: "asc",
                  },
                ],
              },
              constraints: {
                orderBy: {
                  createdAt: "asc",
                },
                include: {
                  columns: {
                    orderBy: {
                      sortOrder: "asc",
                    },
                    include: {
                      column: true,
                    },
                  },
                },
              },
            },
          },
          relationships: {
            orderBy: {
              createdAt: "asc",
            },
          },
        },
      },
    },
  });
}

export function buildProjectExchangeDocument(project: ExportProject): ErdExchangeDocument {
  const tableKeyById = new Map<string, string>();
  const columnKeyById = new Map<string, string>();
  const tableNameCounts = new Map<string, number>();
  const folderByTableKey = new Map<string, string>();

  project.folders.forEach((folder, folderIndex) => {
    const diagram = folder.diagrams[0];
    diagram?.tables.forEach((table, tableIndex) => {
      const tableKey = `f${folderIndex + 1}_t${tableIndex + 1}`;
      tableKeyById.set(table.id, tableKey);
      folderByTableKey.set(tableKey, folder.name);
      table.columns.forEach((column, columnIndex) => {
        columnKeyById.set(column.id, `${tableKey}_c${columnIndex + 1}`);
      });
    });
  });

  const tables = project.folders.flatMap((folder) => {
    const diagram = folder.diagrams[0];
    if (!diagram) {
      return [];
    }

    return diagram.tables.map((table) => {
      const tableKey = tableKeyById.get(table.id) ?? table.id;
      const nameKey = table.name.toLocaleLowerCase("ko-KR");
      const sameNameCount = tableNameCounts.get(nameKey) ?? 0;
      tableNameCounts.set(nameKey, sameNameCount + 1);
      const exportName = sameNameCount === 0 ? table.name : `${folder.name}_${table.name}`;

      return {
        key: tableKey,
        name: exportName,
        displayName: table.displayName,
        secondaryName: table.secondaryName,
        description: table.description,
        positionX: table.positionX,
        positionY: table.positionY,
        columns: table.columns.map((column, columnIndex) => ({
          key: columnKeyById.get(column.id) ?? `${tableKey}_c${columnIndex + 1}`,
          name: column.name,
          displayName: column.displayName,
          type: column.type,
          length: column.length,
          precision: column.precision,
          scale: column.scale,
          nullable: !column.notNull,
          defaultValue: column.defaultValue,
          description: column.description,
          isPrimaryKey: column.isPrimaryKey,
          isUnique: column.isUnique,
          isIndexed: column.isIndexed,
          sortOrder: column.sortOrder,
        })),
        constraints: table.constraints.map((constraint, constraintIndex) => ({
          key: `${tableKey}_k${constraintIndex + 1}`,
          type: constraint.type,
          name: constraint.name,
          columnKeys: constraint.columns
            .map((constraintColumn) => columnKeyById.get(constraintColumn.columnId))
            .filter((columnKey): columnKey is string => Boolean(columnKey)),
        })),
      };
    });
  });

  const relationships = project.folders.flatMap((folder, folderIndex) => {
    const diagram = folder.diagrams[0];
    if (!diagram) {
      return [];
    }

    return diagram.relationships.map((relationship, relationshipIndex) => ({
      key: `f${folderIndex + 1}_r${relationshipIndex + 1}`,
      foreignKeyTableKey: tableKeyById.get(relationship.foreignKeyTableId) ?? "",
      foreignKeyColumnKey: columnKeyById.get(relationship.foreignKeyColumnId) ?? "",
      referencedTableKey: tableKeyById.get(relationship.referencedTableId) ?? "",
      referencedColumnKey: columnKeyById.get(relationship.referencedColumnId) ?? "",
    }));
  });

  return {
    version: 1,
    source: "weberd-project",
    dbms: project.dbmsType,
    folder: {
      name: `${project.name} 전체 내보내기`,
      description: project.description,
    },
    diagram: {
      name: `${project.name} 전체 ERD`,
      description: "프로젝트 전체 업무 ERD를 하나로 묶어 내보낸 파일입니다.",
    },
    tables,
    relationships,
    folderByTableKey: Object.fromEntries(folderByTableKey),
  };
}

export function buildFolderExchangeDocument(folder: ExportFolder, diagram: ExportDiagram): ErdExchangeDocument {
  const tableKeyById = new Map<string, string>();
  const columnKeyById = new Map<string, string>();

  diagram.tables.forEach((table, tableIndex) => {
    const tableKey = `t${tableIndex + 1}`;
    tableKeyById.set(table.id, tableKey);
    table.columns.forEach((column, columnIndex) => {
      columnKeyById.set(column.id, `c${columnIndex + 1}`);
    });
  });

  return {
    version: 1,
    source: "weberd",
    dbms: folder.project.dbmsType,
    folder: {
      name: folder.name,
      description: folder.description,
    },
    diagram: {
      name: diagram.name,
      description: diagram.description,
    },
    tables: diagram.tables.map((table, tableIndex) => {
      const tableKey = tableKeyById.get(table.id) ?? `t${tableIndex + 1}`;

      return {
        key: tableKey,
        name: table.name,
        displayName: table.displayName,
        secondaryName: table.secondaryName,
        description: table.description,
        positionX: table.positionX,
        positionY: table.positionY,
        columns: table.columns.map((column, columnIndex) => ({
          key: columnKeyById.get(column.id) ?? `c${columnIndex + 1}`,
          name: column.name,
          displayName: column.displayName,
          type: column.type,
          length: column.length,
          precision: column.precision,
          scale: column.scale,
          nullable: !column.notNull,
          defaultValue: column.defaultValue,
          description: column.description,
          isPrimaryKey: column.isPrimaryKey,
          isUnique: column.isUnique,
          isIndexed: column.isIndexed,
          sortOrder: column.sortOrder,
        })),
        constraints: table.constraints.map((constraint, constraintIndex) => ({
          key: `${tableKey}_k${constraintIndex + 1}`,
          type: constraint.type,
          name: constraint.name,
          columnKeys: constraint.columns
            .map((constraintColumn) => columnKeyById.get(constraintColumn.columnId))
            .filter((columnKey): columnKey is string => Boolean(columnKey)),
        })),
      };
    }),
    relationships: diagram.relationships.map((relationship, relationshipIndex) => ({
      key: `r${relationshipIndex + 1}`,
      foreignKeyTableKey: tableKeyById.get(relationship.foreignKeyTableId) ?? "",
      foreignKeyColumnKey: columnKeyById.get(relationship.foreignKeyColumnId) ?? "",
      referencedTableKey: tableKeyById.get(relationship.referencedTableId) ?? "",
      referencedColumnKey: columnKeyById.get(relationship.referencedColumnId) ?? "",
    })),
  };
}

export function safeExportFileName(value: string, fallback: string) {
  const normalized = value.trim().replace(/[/\\?%*:|"<>]/g, "-");
  return normalized.length > 0 ? normalized : fallback;
}

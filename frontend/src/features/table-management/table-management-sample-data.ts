import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import type { TableManagementSampleData } from "@/features/table-management/table-management-sample";

const sampleTarget = {
  folderId: "cmp7zpwc2004qctd7ke9x194e",
  projectId: "cmoxytg0o0000wzd72kbg93j9",
};

const sampleFolderInclude = {
  diagrams: {
    include: {
      tables: {
        orderBy: {
          createdAt: "asc" as const,
        },
        include: {
          columns: {
            orderBy: {
              sortOrder: "asc" as const,
            },
          },
          clickhouseOrderByKeys: {
            orderBy: {
              sortOrder: "asc" as const,
            },
            select: {
              columnId: true,
              sortOrder: true,
              column: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          constraints: {
            orderBy: {
              createdAt: "asc" as const,
            },
            include: {
              columns: {
                orderBy: {
                  sortOrder: "asc" as const,
                },
                include: {
                  column: true,
                },
              },
            },
          },
          _count: {
            select: {
              columns: true,
              foreignKeys: true,
              references: true,
            },
          },
        },
      },
    },
  },
};

export async function getTableManagementSampleData(query: {
  folderId?: string;
  projectId?: string;
}) {
  const targetProjectId = query.projectId?.trim() || sampleTarget.projectId;
  const targetFolderId = query.folderId?.trim() || (targetProjectId === sampleTarget.projectId ? sampleTarget.folderId : "");
  const preferredFolder = await prisma.erdFolder.findFirst({
    where: {
      ...(targetFolderId
        ? {
            id: targetFolderId,
          }
        : {}),
      projectId: targetProjectId,
    },
    include: sampleFolderInclude,
  });
  const folder =
    preferredFolder ??
    (await prisma.erdFolder.findFirst({
      where: {
        projectId: targetProjectId,
        diagrams: {
          some: {},
        },
      },
      orderBy: {
        createdAt: "asc",
      },
      include: sampleFolderInclude,
    }));

  const diagram = folder?.diagrams[0];

  if (!folder || !diagram) {
    notFound();
  }

  const constraintNamingRules = await prisma.projectConstraintNamingRule.findMany({
    where: {
      projectId: folder.projectId,
    },
    orderBy: {
      type: "asc",
    },
  });
  const project = await prisma.project.findUnique({
    where: {
      id: folder.projectId,
    },
    select: {
      dbmsType: true,
    },
  });

  return {
    folderName: folder.name,
    tables: diagram.tables.map((table): TableManagementSampleData => {
      const relationshipCount = table._count.foreignKeys + table._count.references;

      return {
        auxiliaryName: folder.name,
        clickhouseOrderByKeys: table.clickhouseOrderByKeys.map((key) => ({
          columnId: key.columnId,
          name: key.column.name,
          sortOrder: key.sortOrder,
        })),
        columns: table.columns.map((column) => ({
          defaultValue: column.defaultValue ?? "",
          description: column.description ?? "",
          displayName: column.displayName ?? "",
          id: column.id,
          isPrimaryKey: column.isPrimaryKey,
          key: getColumnKey(column.id, table.constraints),
          length: formatColumnLength(column),
          name: column.name,
          notNull: column.notNull ? "NOT NULL" : "NULL",
          notNullValue: column.notNull,
          scale: column.scale?.toString() ?? "",
          sortOrder: column.sortOrder,
          type: column.type,
        })),
        constraintNamingRules: constraintNamingRules.map((rule) => ({
          format: rule.format,
          prefix: rule.prefix,
          separator: rule.separator,
          type: rule.type,
        })),
        constraints: table.constraints.map((constraint) => ({
          columns: constraint.columns.map((constraintColumn) => ({
            displayName: constraintColumn.column.displayName ?? "",
            id: constraintColumn.columnId,
            name: constraintColumn.column.name,
            sortOrder: constraintColumn.sortOrder,
          })),
          id: constraint.id,
          name: constraint.name,
          nameSource: constraint.nameSource,
          type: constraint.type,
        })),
        description: table.description ?? "",
        dbmsType: project?.dbmsType ?? "POSTGRESQL",
        diagramId: diagram.id,
        displayName: table.displayName ?? table.name,
        folderId: folder.id,
        id: table.id,
        name: table.name,
        projectId: folder.projectId,
        relationshipTables: diagram.tables.map((diagramTable) => ({
          columns: diagramTable.columns.map((column) => ({
            id: column.id,
            name: column.name,
          })),
          displayName: diagramTable.displayName ?? diagramTable.name,
          id: diagramTable.id,
          name: diagramTable.name,
        })),
        relationships: [],
        relationshipSummary:
          relationshipCount > 0
            ? `연결된 관계 ${relationshipCount}개 · 참조 ${table._count.foreignKeys}개 · 참조받음 ${table._count.references}개`
            : "연결된 관계가 없습니다.",
      };
    }),
  };
}

function getColumnKey(
  columnId: string,
  constraints: Array<{
    type: "PRIMARY_KEY" | "UNIQUE" | "INDEX";
    columns: Array<{
      columnId: string;
    }>;
  }>,
) {
  const keyTypes = constraints
    .filter((constraint) => constraint.columns.some((constraintColumn) => constraintColumn.columnId === columnId))
    .map((constraint) => constraint.type);

  if (keyTypes.includes("PRIMARY_KEY")) {
    return "PK";
  }

  if (keyTypes.includes("UNIQUE")) {
    return "UK";
  }

  if (keyTypes.includes("INDEX")) {
    return "IDX";
  }

  return "-";
}

function formatColumnLength(column: {
  length: number | null;
  precision: number | null;
}) {
  if (column.length !== null) {
    return column.length.toString();
  }

  if (column.precision !== null) {
    return column.precision.toString();
  }

  return "";
}

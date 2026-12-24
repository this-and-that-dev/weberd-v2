import { notFound } from "next/navigation";
import { Prisma, type DbmsType, type ProjectRole } from "@prisma/client";
import { parseRelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route.mjs";
import type { RelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route";
import { buildDashboardDesignHealth } from "@/features/dashboard/design-health-summary.mjs";
import { prisma } from "@/lib/db/prisma";
import { decryptUserPii } from "@/lib/security/user-pii-crypto.mjs";
import { compareProjectOptionNames } from "@/server/projects/project-option-sort.mjs";
import { PermissionError, requireProjectOwner, requireProjectRole } from "@/server/projects/permissions";

function decryptUserEmail(user: { emailEncrypted: string | null }) {
  return user.emailEncrypted ? decryptUserPii(user.emailEncrypted) : "";
}

function mapUserEmail<User extends { emailEncrypted: string | null }>(user: User) {
  const { emailEncrypted, ...rest } = user;

  return {
    ...rest,
    email: decryptUserEmail({ emailEncrypted }),
  };
}

function mapOptionalUserEmail(user: unknown) {
  if (!user || typeof user !== "object" || !("emailEncrypted" in user)) {
    return null;
  }

  return mapUserEmail(user as { emailEncrypted: string | null });
}

function getFolderActivity(folder: {
  updatedAt: Date;
  updatedBy?: { name: string; emailEncrypted: string | null } | null;
  diagrams: {
    updatedAt: Date;
    updatedBy?: { name: string; emailEncrypted: string | null } | null;
  }[];
}) {
  const latestDiagram = folder.diagrams[0];

  if (latestDiagram && latestDiagram.updatedAt > folder.updatedAt) {
    return {
      latestUpdatedAt: latestDiagram.updatedAt,
      latestUpdatedBy: latestDiagram.updatedBy ? mapUserEmail(latestDiagram.updatedBy) : null,
    };
  }

  return {
    latestUpdatedAt: folder.updatedAt,
    latestUpdatedBy: folder.updatedBy ? mapUserEmail(folder.updatedBy) : null,
  };
}

type FolderErdAccess = {
  dbmsType: DbmsType;
  role: ProjectRole;
};

type FolderDdlColumn = {
  defaultValue: string | null;
  description: string | null;
  displayName: string | null;
  id: string;
  isPrimaryKey: boolean;
  length: number | null;
  name: string;
  notNull: boolean;
  precision: number | null;
  scale: number | null;
  type: string;
};

async function requireProjectRoleAndDbms(projectId: string, userId: string) {
  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId,
        userId,
      },
    },
    select: {
      role: true,
      project: {
        select: {
          dbmsType: true,
        },
      },
    },
  });

  if (!membership) {
    throw new PermissionError("프로젝트에 접근할 수 없습니다.");
  }

  return {
    dbmsType: membership.project.dbmsType,
    role: membership.role,
  };
}

function shouldIncludeRelationshipRouteOffset(relationship: {
  routeBendOffsetX: number;
  routeBendOffsetY: number;
  routeSourceOffsetY: number;
  routeTargetOffsetX: number;
  routeTargetOffsetY: number;
  routeTargetCornerOffsetY: number;
  routeWaypoints?: RelationshipRouteWaypoints | null;
}) {
  return (
    relationship.routeBendOffsetX !== 0
    || relationship.routeBendOffsetY !== 0
    || relationship.routeSourceOffsetY !== 0
    || relationship.routeTargetOffsetX !== 0
    || relationship.routeTargetOffsetY !== 0
    || relationship.routeTargetCornerOffsetY !== 0
    || relationship.routeWaypoints != null
  );
}

function formatDdlColumnLength(column: Pick<FolderDdlColumn, "length" | "precision">) {
  if (column.length !== null) {
    return column.length.toString();
  }

  if (column.precision !== null) {
    return column.precision.toString();
  }

  return null;
}

function withDerivedTableRelationshipCounts<Folder extends {
  diagrams: Array<{
    relationships: Array<{
      foreignKeyTableId: string;
      referencedTableId: string;
    }>;
    tables: Array<{
      id: string;
      _count: {
        columns: number;
        foreignKeys?: number;
        references?: number;
      };
    }>;
  }>;
}>(folder: Folder) {
  return {
    ...folder,
    diagrams: folder.diagrams.map((diagram) => {
      const foreignKeyCounts = new Map<string, number>();
      const referenceCounts = new Map<string, number>();

      diagram.relationships.forEach((relationship) => {
        foreignKeyCounts.set(relationship.foreignKeyTableId, (foreignKeyCounts.get(relationship.foreignKeyTableId) ?? 0) + 1);
        referenceCounts.set(relationship.referencedTableId, (referenceCounts.get(relationship.referencedTableId) ?? 0) + 1);
      });

      return {
        ...diagram,
        tables: diagram.tables.map((table) => ({
          ...table,
          clickhouseOrderByKeys: "clickhouseOrderByKeys" in table ? table.clickhouseOrderByKeys : [],
          _count: {
            ...table._count,
            foreignKeys: foreignKeyCounts.get(table.id) ?? 0,
            references: referenceCounts.get(table.id) ?? 0,
          },
        })),
      };
    }),
  };
}

async function getCustomizedRelationshipRouteOffsets(diagramIds: string[]) {
  if (diagramIds.length === 0) {
    return new Map<string, {
      routeBendOffsetX: number;
      routeBendOffsetY: number;
      routeSourceOffsetY: number;
      routeTargetOffsetX: number;
      routeTargetOffsetY: number;
      routeTargetCornerOffsetY: number;
      routeWaypoints: RelationshipRouteWaypoints | null;
    }>();
  }

  const relationships = await prisma.relationship.findMany({
    where: {
      diagramId: {
        in: diagramIds,
      },
      OR: [
        { routeBendOffsetX: { not: 0 } },
        { routeBendOffsetY: { not: 0 } },
        { routeSourceOffsetY: { not: 0 } },
        { routeTargetOffsetX: { not: 0 } },
        { routeTargetOffsetY: { not: 0 } },
        { routeTargetCornerOffsetY: { not: 0 } },
        { routeWaypoints: { not: Prisma.DbNull } },
      ],
    },
    select: {
      id: true,
      routeBendOffsetX: true,
      routeBendOffsetY: true,
      routeSourceOffsetY: true,
      routeTargetOffsetX: true,
      routeTargetOffsetY: true,
      routeTargetCornerOffsetY: true,
      routeWaypoints: true,
    },
  });

  return new Map(
    relationships.map((relationship) => [
      relationship.id,
      {
        ...relationship,
        routeWaypoints: parseRelationshipRouteWaypoints(relationship.routeWaypoints),
      },
    ]),
  );
}

function withCustomizedRelationshipRouteOffsets<Folder extends {
  diagrams: Array<{
    relationships: Array<{
      id: string;
    }>;
  }>;
}>(folder: Folder, offsetsByRelationshipId: Map<string, {
  routeBendOffsetX: number;
  routeBendOffsetY: number;
  routeSourceOffsetY: number;
  routeTargetOffsetX: number;
  routeTargetOffsetY: number;
  routeTargetCornerOffsetY: number;
  routeWaypoints: RelationshipRouteWaypoints | null;
}>) {
  return {
    ...folder,
    diagrams: folder.diagrams.map((diagram) => ({
      ...diagram,
      relationships: diagram.relationships.map((relationship) => {
        const routeOffset = offsetsByRelationshipId.get(relationship.id);

        return routeOffset && shouldIncludeRelationshipRouteOffset(routeOffset)
          ? {
              ...relationship,
              ...routeOffset,
            }
          : relationship;
      }),
    })),
  };
}

export async function listProjectsForUser(userId: string) {
  return prisma.project.findMany({
    where: {
      deletedAt: null,
      members: {
        some: {
          userId,
        },
      },
    },
    include: {
      members: {
        where: {
          userId,
        },
      },
      folders: {
        select: {
          id: true,
          name: true,
          updatedAt: true,
          updatedById: true,
          diagrams: {
            select: {
              id: true,
              name: true,
              updatedAt: true,
              updatedById: true,
            },
            orderBy: {
              updatedAt: "desc",
            },
            take: 1,
          },
          _count: {
            select: {
              diagrams: true,
            },
          },
        },
        orderBy: {
          updatedAt: "desc",
        },
      },
      _count: {
        select: {
          members: true,
        },
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
  });
}

export async function listProjectOptionsForUser(userId: string) {
  const projects = await prisma.project.findMany({
    where: {
      deletedAt: null,
      members: {
        some: {
          userId,
        },
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
    select: {
      id: true,
      name: true,
      dbmsType: true,
      members: {
        where: {
          userId,
        },
        select: {
          role: true,
        },
        take: 1,
      },
    },
  });

  return [...projects].sort(compareProjectOptionNames);
}

export async function listDashboardDesignHealthForUser(userId: string) {
  const projects = await prisma.project.findMany({
    where: {
      deletedAt: null,
      members: {
        some: {
          userId,
        },
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
    select: {
      id: true,
      name: true,
      folders: {
        orderBy: {
          name: "asc",
        },
        select: {
          id: true,
          name: true,
          diagrams: {
            select: {
              id: true,
              tables: {
                orderBy: {
                  name: "asc",
                },
                select: {
                  id: true,
                  name: true,
                  displayName: true,
                  description: true,
                  columns: {
                    orderBy: {
                      sortOrder: "asc",
                    },
                    select: {
                      id: true,
                      name: true,
                      displayName: true,
                      description: true,
                      isPrimaryKey: true,
                    },
                  },
                  foreignKeys: {
                    select: {
                      id: true,
                    },
                  },
                  references: {
                    select: {
                      id: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return buildDashboardDesignHealth(projects);
}

export async function listDeletedProjectsForUser(userId: string) {
  return prisma.project.findMany({
    where: {
      deletedAt: {
        not: null,
      },
      members: {
        some: {
          role: "OWNER",
          userId,
        },
      },
    },
    select: {
      dbmsType: true,
      deletedAt: true,
      deletedBy: {
        select: {
          name: true,
        },
      },
      description: true,
      id: true,
      name: true,
      _count: {
        select: {
          folders: true,
          members: true,
        },
      },
    },
    orderBy: {
      deletedAt: "desc",
    },
  });
}

export async function getProjectOverviewForUser(projectId: string, userId: string) {
  const role = await requireProjectRole(projectId, userId);
  const project = await prisma.project.findUnique({
    where: {
      id: projectId,
    },
    include: {
      folders: {
        include: {
          updatedBy: {
            select: {
              name: true,
              emailEncrypted: true,
            },
          },
          diagrams: {
            orderBy: {
              updatedAt: "desc",
            },
            include: {
              updatedBy: {
                select: {
                  name: true,
                  emailEncrypted: true,
                },
              },
              _count: {
                select: {
                  tables: true,
                  relationships: true,
                },
              },
              tables: {
                orderBy: {
                  name: "asc",
                },
                select: {
                  id: true,
                  name: true,
                  displayName: true,
                  updatedAt: true,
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
          _count: {
            select: {
              diagrams: true,
            },
          },
        },
        orderBy: {
          name: "asc",
        },
      },
      members: {
        include: {
          user: {
            select: {
              id: true,
              image: true,
              name: true,
              emailEncrypted: true,
            },
          },
        },
        orderBy: [
          {
            role: "asc",
          },
          {
            createdAt: "asc",
          },
        ],
      },
      _count: {
        select: {
          members: true,
        },
      },
    },
  });

  if (!project) {
    notFound();
  }

  return {
    project: {
      ...project,
      _count: project._count,
      members: project.members.map((member) => ({
        ...member,
        user: mapUserEmail(member.user),
      })),
      folders: project.folders.map((folder) => ({
        ...folder,
        updatedBy: folder.updatedBy ? mapUserEmail(folder.updatedBy) : null,
        _count: folder._count,
        diagrams: folder.diagrams.map((diagram) => ({
          ...diagram,
          updatedBy: diagram.updatedBy ? mapUserEmail(diagram.updatedBy) : null,
        })),
        ...getFolderActivity(folder),
      })),
    },
    role,
  };
}

export async function getFolderErdVersionForUser(projectId: string, folderId: string, userId: string) {
  await requireProjectRole(projectId, userId);

  const folder = await prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId,
    },
    select: {
      updatedAt: true,
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        select: {
          updatedAt: true,
        },
        take: 1,
      },
    },
  });

  if (!folder) {
    notFound();
  }

  const latestDiagram = folder.diagrams[0];
  const latestUpdatedAt =
    latestDiagram && latestDiagram.updatedAt > folder.updatedAt
      ? latestDiagram.updatedAt
      : folder.updatedAt;

  return latestUpdatedAt.toISOString();
}

export async function getFolderErdVersionAndAccessForUser(
  projectId: string,
  folderId: string,
  userId: string,
  access?: FolderErdAccess,
) {
  const resolvedAccess = access ?? await requireProjectRoleAndDbms(projectId, userId);

  const folder = await prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId,
    },
    select: {
      updatedAt: true,
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        select: {
          updatedAt: true,
        },
        take: 1,
      },
    },
  });

  if (!folder) {
    notFound();
  }

  const latestDiagram = folder.diagrams[0];
  const latestUpdatedAt =
    latestDiagram && latestDiagram.updatedAt > folder.updatedAt
      ? latestDiagram.updatedAt
      : folder.updatedAt;

  return {
    ...resolvedAccess,
    erdVersion: latestUpdatedAt.toISOString(),
  };
}

export async function getSharedProjectOverview(shareToken: string) {
  const project = await prisma.project.findFirst({
    where: {
      deletedAt: null,
      shareToken,
      isShareEnabled: true,
    },
    include: {
      folders: {
        include: {
          diagrams: {
            orderBy: {
              updatedAt: "desc",
            },
            include: {
              _count: {
                select: {
                  tables: true,
                  relationships: true,
                },
              },
              tables: {
                orderBy: {
                  name: "asc",
                },
                select: {
                  id: true,
                  name: true,
                  displayName: true,
                  updatedAt: true,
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
          _count: {
            select: {
              diagrams: true,
            },
          },
        },
        orderBy: {
          name: "asc",
        },
      },
    },
  });

  if (!project) {
    return null;
  }

  return {
    project: {
      ...project,
      members: [],
      folders: project.folders.map((folder) => ({
        ...folder,
        latestUpdatedAt: folder.updatedAt,
        latestUpdatedBy: null,
        diagrams: folder.diagrams.map((diagram) => ({
          ...diagram,
          updatedBy: null,
        })),
      })),
    },
  };
}

export type ProjectSearchMatch = {
  kind: "table" | "column";
  folderId: string;
  folderName: string;
  tableId: string;
  tableName: string;
  columnId?: string;
  columnName?: string;
};

export type ProjectSearchGroup = {
  folderId: string;
  folderName: string;
  matches: ProjectSearchMatch[];
};

const PROJECT_SEARCH_RESULT_LIMIT = 120;

function getProjectSearchGroups(matches: ProjectSearchMatch[]) {
  const groups = new Map<string, ProjectSearchGroup>();

  for (const match of matches) {
    const group = groups.get(match.folderId) ?? {
      folderId: match.folderId,
      folderName: match.folderName,
      matches: [],
    };

    group.matches.push(match);
    groups.set(match.folderId, group);
  }

  return Array.from(groups.values()).sort((left, right) => left.folderName.localeCompare(right.folderName, "ko"));
}

async function searchProjectTablesAndColumns(projectId: string, keyword: string) {
  const normalizedKeyword = keyword.trim();

  if (normalizedKeyword.length < 2) {
    return [];
  }

  const [tables, columns] = await Promise.all([
    prisma.tableNode.findMany({
      where: {
        projectId,
        OR: [
          {
            name: {
              contains: normalizedKeyword,
              mode: "insensitive",
            },
          },
          {
            displayName: {
              contains: normalizedKeyword,
              mode: "insensitive",
            },
          },
        ],
      },
      orderBy: {
        name: "asc",
      },
      take: PROJECT_SEARCH_RESULT_LIMIT,
      select: {
        id: true,
        name: true,
        displayName: true,
        diagram: {
          select: {
            folder: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    }),
    prisma.columnDefinition.findMany({
      where: {
        projectId,
        OR: [
          {
            name: {
              contains: normalizedKeyword,
              mode: "insensitive",
            },
          },
          {
            displayName: {
              contains: normalizedKeyword,
              mode: "insensitive",
            },
          },
        ],
      },
      orderBy: {
        name: "asc",
      },
      take: PROJECT_SEARCH_RESULT_LIMIT,
      select: {
        id: true,
        name: true,
        displayName: true,
        table: {
          select: {
            id: true,
            name: true,
            displayName: true,
            diagram: {
              select: {
                folder: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  return getProjectSearchGroups([
    ...tables.map((table) => ({
      kind: "table" as const,
      folderId: table.diagram.folder.id,
      folderName: table.diagram.folder.name,
      tableId: table.id,
      tableName: table.displayName || table.name,
    })),
    ...columns.map((column) => ({
      kind: "column" as const,
      folderId: column.table.diagram.folder.id,
      folderName: column.table.diagram.folder.name,
      tableId: column.table.id,
      tableName: column.table.displayName || column.table.name,
      columnId: column.id,
      columnName: column.displayName || column.name,
    })),
  ]);
}

export async function searchProjectForUser(projectId: string, userId: string, keyword: string) {
  await requireProjectRole(projectId, userId);

  return searchProjectTablesAndColumns(projectId, keyword);
}

export async function searchSharedProject(shareToken: string, keyword: string) {
  const project = await prisma.project.findFirst({
    where: {
      deletedAt: null,
      shareToken,
      isShareEnabled: true,
    },
    select: {
      id: true,
      dbmsType: true,
    },
  });

  if (!project) {
    return null;
  }

  return searchProjectTablesAndColumns(project.id, keyword);
}

export async function getProjectShellForUser(projectId: string, userId: string) {
  const role = await requireProjectRole(projectId, userId);
  const project = await prisma.project.findUnique({
    where: {
      id: projectId,
    },
    select: {
      id: true,
      name: true,
      description: true,
      dbmsType: true,
    },
  });

  if (!project) {
    notFound();
  }

  return {
    project,
    role,
  };
}

export async function getProjectSettingsForUser(projectId: string, userId: string) {
  const role = await requireProjectOwner(projectId, userId);
  const project = await prisma.project.findUnique({
    where: {
      id: projectId,
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              image: true,
              name: true,
              emailEncrypted: true,
            },
          },
        },
        orderBy: [
          {
            role: "asc",
          },
          {
            createdAt: "asc",
          },
        ],
      },
      _count: {
        select: {
          members: true,
        },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const availableMembers = await prisma.user.findMany({
    where: {
      id: {
        not: userId,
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
      image: true,
      name: true,
      emailEncrypted: true,
    },
  });

  return {
    availableMembers: availableMembers.map(mapUserEmail),
    project: {
      ...project,
      _count: project._count,
      members: project.members.map((member) => ({
        ...member,
        user: mapUserEmail(member.user),
      })),
    },
    role,
  };
}

export async function getProjectShareMembersForUser(projectId: string, userId: string) {
  const role = await requireProjectRole(projectId, userId);
  const project = await prisma.project.findUnique({
    where: {
      id: projectId,
    },
    select: {
      isShareEnabled: true,
      shareToken: true,
    },
  });

  if (!project) {
    notFound();
  }

  const members = await prisma.projectMember.findMany({
    where: {
      projectId,
    },
    include: {
      user: {
        select: {
          id: true,
          image: true,
          name: true,
          emailEncrypted: true,
        },
      },
    },
    orderBy: [
      {
        role: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
  });
  const memberUserIds = new Set(members.map((member) => member.userId));
  const availableMembers = await prisma.user.findMany({
    where: {
      id: {
        notIn: Array.from(memberUserIds),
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
      image: true,
      name: true,
      emailEncrypted: true,
    },
  });

  return {
    availableMembers: availableMembers.map(mapUserEmail),
    members: members.map((member) => ({
      ...member,
      user: mapUserEmail(member.user),
    })),
    shareSettings: {
      isShareEnabled: project.isShareEnabled,
      shareToken: project.shareToken,
    },
    role,
  };
}

export async function getFolderErdForUser(
  projectId: string,
  folderId: string,
  userId: string,
  access?: FolderErdAccess,
) {
  const { role } = access ?? await requireProjectRoleAndDbms(projectId, userId);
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
        include: {
          _count: {
            select: {
              tables: true,
              relationships: true,
            },
          },
          textNotes: {
            orderBy: {
              createdAt: "asc",
            },
          },
          tables: {
            orderBy: {
              name: "asc",
            },
            select: {
              id: true,
              name: true,
              displayName: true,
              updatedAt: true,
              positionX: true,
              positionY: true,
              width: true,
              height: true,
              _count: {
                select: {
                  columns: true,
                },
              },
              columns: {
                orderBy: {
                  sortOrder: "asc",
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
                  isPrimaryKey: true,
                },
              },
            },
          },
          relationships: {
            orderBy: {
              createdAt: "asc",
            },
            select: {
              id: true,
              relationshipType: true,
              manyToManyGroupId: true,
              foreignKeyTableId: true,
              foreignKeyColumnId: true,
              referencedTableId: true,
              referencedColumnId: true,
            },
          },
        },
      },
      _count: {
        select: {
          diagrams: true,
        },
      },
    },
  });

  if (!folder) {
    notFound();
  }

  const customizedRouteOffsets = await getCustomizedRelationshipRouteOffsets(folder.diagrams.map((diagram) => diagram.id));
  const optimizedFolder = withCustomizedRelationshipRouteOffsets(
    withDerivedTableRelationshipCounts(folder),
    customizedRouteOffsets,
  );

  return {
    folder: {
      ...optimizedFolder,
      updatedBy: "updatedBy" in optimizedFolder ? mapOptionalUserEmail(optimizedFolder.updatedBy) : null,
      _count: optimizedFolder._count,
      diagrams: optimizedFolder.diagrams.map((diagram) => ({
        ...diagram,
        updatedBy: "updatedBy" in diagram ? mapOptionalUserEmail(diagram.updatedBy) : null,
      })),
      ...getFolderActivity(optimizedFolder),
    },
    role,
  };
}

export async function getProjectTableDetailForUser(
  projectId: string,
  tableId: string,
  userId: string,
  access?: FolderErdAccess,
) {
  const { role } = access ?? await requireProjectRoleAndDbms(projectId, userId);
  const table = await prisma.tableNode.findFirst({
    where: {
      id: tableId,
      projectId,
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      secondaryName: true,
      description: true,
      updatedAt: true,
      positionX: true,
      positionY: true,
      width: true,
      height: true,
      _count: {
        select: {
          columns: true,
          foreignKeys: true,
          references: true,
        },
      },
      columns: {
        orderBy: {
          sortOrder: "asc",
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
      },
      constraints: {
        orderBy: [
          {
            type: "asc",
          },
          {
            createdAt: "asc",
          },
        ],
        select: {
          id: true,
          name: true,
          nameSource: true,
          type: true,
          columns: {
            orderBy: {
              sortOrder: "asc",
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
        },
      },
      clickhouseOrderByKeys: {
        orderBy: {
          sortOrder: "asc",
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
    },
  });

  if (!table) {
    notFound();
  }

  return {
    role,
    table,
  };
}

export async function getFolderDdlExportTablesForUser(
  projectId: string,
  folderId: string,
  userId: string,
  access?: FolderErdAccess,
) {
  const { role } = access ?? await requireProjectRoleAndDbms(projectId, userId);
  const folder = await prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId,
    },
    select: {
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        take: 1,
        select: {
          tables: {
            orderBy: {
              name: "asc",
            },
            select: {
              id: true,
              name: true,
              displayName: true,
              columns: {
                orderBy: {
                  sortOrder: "asc",
                },
                select: {
                  id: true,
                  name: true,
                  displayName: true,
                  description: true,
                  type: true,
                  length: true,
                  precision: true,
                  scale: true,
                  notNull: true,
                  isPrimaryKey: true,
                  defaultValue: true,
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
              },
              clickhouseOrderByKeys: {
                orderBy: {
                  sortOrder: "asc",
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
            },
          },
        },
      },
    },
  });

  if (!folder) {
    notFound();
  }

  const diagram = folder.diagrams[0];
  const tables = diagram?.tables ?? [];

  return {
    role,
    tables: tables.map((table) => ({
      id: table.id,
      name: table.name,
      displayName: table.displayName,
      clickhouseOrderByKeys: table.clickhouseOrderByKeys.map((key) => ({
        columnId: key.columnId,
        name: key.column.name,
        sortOrder: key.sortOrder,
      })),
      columns: table.columns.map((column) => ({
        id: column.id,
        name: column.name,
        displayName: column.displayName,
        description: column.description,
        type: column.type,
        length: formatDdlColumnLength(column),
        precision: column.precision,
        scale: column.scale?.toString() ?? null,
        notNull: column.notNull,
        isPrimaryKey: column.isPrimaryKey,
        defaultValue: column.defaultValue,
        clickhouseAttributes: column.dbmsAttributes.map((attribute) => ({
          kind: attribute.kind,
          expression: attribute.expression,
          sortOrder: attribute.sortOrder,
        })),
      })),
    })),
  };
}

export async function getSharedFolderErd(shareToken: string, folderId: string) {
  const project = await prisma.project.findFirst({
    where: {
      deletedAt: null,
      shareToken,
      isShareEnabled: true,
    },
    select: {
      id: true,
    },
  });

  if (!project) {
    return null;
  }

  const folder = await prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId: project.id,
    },
    include: {
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        include: {
          _count: {
            select: {
              tables: true,
              relationships: true,
            },
          },
          textNotes: {
            orderBy: {
              createdAt: "asc",
            },
          },
          tables: {
            orderBy: {
              name: "asc",
            },
            select: {
              id: true,
              name: true,
              displayName: true,
              positionX: true,
              positionY: true,
              width: true,
              height: true,
              _count: {
                select: {
                  columns: true,
                },
              },
              columns: {
                orderBy: {
                  sortOrder: "asc",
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
                  isPrimaryKey: true,
                },
              },
            },
          },
          relationships: {
            orderBy: {
              createdAt: "asc",
            },
            select: {
              id: true,
              relationshipType: true,
              manyToManyGroupId: true,
              foreignKeyTableId: true,
              foreignKeyColumnId: true,
              referencedTableId: true,
              referencedColumnId: true,
            },
          },
        },
      },
      _count: {
        select: {
          diagrams: true,
        },
      },
    },
  });

  if (!folder) {
    return null;
  }

  const customizedRouteOffsets = await getCustomizedRelationshipRouteOffsets(folder.diagrams.map((diagram) => diagram.id));
  const optimizedFolder = withCustomizedRelationshipRouteOffsets(
    withDerivedTableRelationshipCounts(folder),
    customizedRouteOffsets,
  );

  return {
    folder: {
      ...optimizedFolder,
      updatedBy: null,
      latestUpdatedAt: optimizedFolder.updatedAt,
      latestUpdatedBy: null,
      diagrams: optimizedFolder.diagrams.map((diagram) => ({
        ...diagram,
        updatedBy: null,
      })),
    },
  };
}

export async function getSharedProjectTableDetail(shareToken: string, tableId: string) {
  const project = await prisma.project.findFirst({
    where: {
      deletedAt: null,
      shareToken,
      isShareEnabled: true,
    },
    select: {
      id: true,
    },
  });

  if (!project) {
    return null;
  }

  const table = await prisma.tableNode.findFirst({
    where: {
      id: tableId,
      projectId: project.id,
    },
    select: {
      id: true,
      name: true,
      displayName: true,
      secondaryName: true,
      description: true,
      updatedAt: true,
      positionX: true,
      positionY: true,
      width: true,
      height: true,
      _count: {
        select: {
          columns: true,
          foreignKeys: true,
          references: true,
        },
      },
      columns: {
        orderBy: {
          sortOrder: "asc",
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
        },
      },
      constraints: {
        orderBy: [
          {
            type: "asc",
          },
          {
            createdAt: "asc",
          },
        ],
        select: {
          id: true,
          name: true,
          nameSource: true,
          type: true,
          columns: {
            orderBy: {
              sortOrder: "asc",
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
        },
      },
      clickhouseOrderByKeys: {
        orderBy: {
          sortOrder: "asc",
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
    },
  });

  return table;
}

export async function getSharedFolderErdVersion(shareToken: string, folderId: string) {
  const folder = await prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      project: {
        shareToken,
        isShareEnabled: true,
      },
    },
    select: {
      updatedAt: true,
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        select: {
          updatedAt: true,
        },
        take: 1,
      },
    },
  });

  if (!folder) {
    return null;
  }

  const latestDiagram = folder.diagrams[0];
  const latestUpdatedAt =
    latestDiagram && latestDiagram.updatedAt > folder.updatedAt
      ? latestDiagram.updatedAt
      : folder.updatedAt;

  return latestUpdatedAt.toISOString();
}

export async function getFolderForUser(projectId: string, folderId: string, userId: string) {
  const role = await requireProjectRole(projectId, userId);
  const folder = await prisma.erdFolder.findFirst({
    where: {
      id: folderId,
      projectId,
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          dbmsType: true,
        },
      },
      updatedBy: {
        select: {
          name: true,
          emailEncrypted: true,
        },
      },
      diagrams: {
        orderBy: {
          updatedAt: "desc",
        },
        include: {
          updatedBy: {
            select: {
              name: true,
              emailEncrypted: true,
            },
          },
          _count: {
            select: {
              tables: true,
              relationships: true,
            },
          },
        },
      },
    },
  });

  if (!folder) {
    notFound();
  }

  return {
    folder: {
      ...folder,
      updatedBy: folder.updatedBy ? mapUserEmail(folder.updatedBy) : null,
      diagrams: folder.diagrams.map((diagram) => ({
        ...diagram,
        updatedBy: diagram.updatedBy ? mapUserEmail(diagram.updatedBy) : null,
      })),
      projectDbmsType: folder.project.dbmsType,
      ...getFolderActivity(folder),
    },
    role,
  };
}

import type { DbmsType, ProjectRole } from "@prisma/client";
import type { RelationshipRouteWaypoints } from "@/features/projects/canvas/orthogonal-relationship-route";
import { formatDashboardDateTime } from "@/features/dashboard/dashboard-date-format.mjs";
import { prisma } from "@/lib/db/prisma";
import { canEditProjectData } from "@/server/projects/permissions";
import {
  getFolderErdForUser,
  getProjectOverviewForUser,
  getSharedProjectOverview,
  listProjectOptionsForUser,
} from "@/server/projects/queries";

const SMALL_FOLDER_EAGER_TABLE_LIMIT = 20;
const SMALL_FOLDER_EAGER_COLUMN_LIMIT = 500;
const SMALL_FOLDER_EAGER_RELATIONSHIP_LIMIT = 150;

export type ProjectColumn = {
  id: string;
  name: string;
  displayName: string | null;
  type: string;
  length: number | null;
  precision: number | null;
  scale: number | null;
  updatedAt: Date;
  notNull: boolean;
  defaultValue: string | null;
  description: string | null;
  isPrimaryKey: boolean;
  isUnique: boolean;
  isIndexed: boolean;
};

export type ProjectConstraint = {
  id: string;
  type: "PRIMARY_KEY" | "UNIQUE" | "INDEX";
  name: string;
  nameSource: "AUTO" | "MANUAL";
  columns: {
    columnId: string;
    sortOrder: number;
    column: {
      id: string;
      name: string;
    };
  }[];
};

export type ProjectClickHouseOrderByKey = {
  columnId: string;
  sortOrder: number;
  column: {
    id: string;
    name: string;
  };
};

export type ProjectTable = {
  id: string;
  name: string;
  displayName: string | null;
  secondaryName: string | null;
  description: string | null;
  updatedAt: Date;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  columns: ProjectColumn[];
  constraints: ProjectConstraint[];
  clickhouseOrderByKeys: ProjectClickHouseOrderByKey[];
  _count: {
    columns: number;
    foreignKeys: number;
    references: number;
  };
};

export type ProjectRelationship = {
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
    displayName: string | null;
  };
  foreignKeyColumn: {
    id: string;
    name: string;
  };
  referencedTable: {
    id: string;
    name: string;
    displayName: string | null;
  };
  referencedColumn: {
    id: string;
    name: string;
  };
};

export type ProjectTextNote = {
  id: string;
  content: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fontSize: number;
};

export type ProjectDiagram = {
  id: string;
  name: string;
  description: string | null;
  updatedAt: Date;
  updatedBy: {
    name: string;
    email: string;
  } | null;
  _count: {
    tables: number;
    relationships: number;
  };
  tables: ProjectTable[];
  relationships: ProjectRelationship[];
  textNotes: ProjectTextNote[];
};

export type ProjectFolder = {
  id: string;
  name: string;
  description: string | null;
  updatedAt: Date;
  latestUpdatedAt: Date;
  latestUpdatedBy: {
    name: string;
    email: string;
  } | null;
  isErdLoaded?: boolean;
  diagrams: ProjectDiagram[];
  _count: {
    diagrams: number;
  };
};

export type ProjectMember = {
  id: string;
  role: "OWNER" | "EDITOR";
  user: {
    id: string;
    image: string | null;
    name: string | null;
    email: string | null;
  };
};

export type ProjectDetailQuery = {
  folderId?: string;
  search?: string;
};

type ProjectRelationshipWithOptionalLabels = Omit<
  ProjectRelationship,
  "foreignKeyColumn" | "foreignKeyTable" | "referencedColumn" | "referencedTable"
> & Partial<Pick<ProjectRelationship, "foreignKeyColumn" | "foreignKeyTable" | "referencedColumn" | "referencedTable">>;

function shouldEagerLoadFolderErd(folder: ProjectFolder) {
  const totals = folder.diagrams.reduce(
    (current, diagram) => ({
      columns: current.columns + diagram.tables.reduce((sum, table) => sum + table._count.columns, 0),
      relationships: current.relationships + diagram._count.relationships,
      tables: current.tables + diagram._count.tables,
    }),
    {
      columns: 0,
      relationships: 0,
      tables: 0,
    },
  );

  return (
    totals.tables <= SMALL_FOLDER_EAGER_TABLE_LIMIT
    && totals.columns <= SMALL_FOLDER_EAGER_COLUMN_LIMIT
    && totals.relationships <= SMALL_FOLDER_EAGER_RELATIONSHIP_LIMIT
  );
}

function hydrateFolderRelationshipLabels(folder: ProjectFolder): ProjectFolder {
  return {
    ...folder,
    isErdLoaded: true,
    diagrams: folder.diagrams.map((diagram) => {
      const tablesById = new Map(diagram.tables.map((table) => [table.id, table]));
      const columnsById = new Map(diagram.tables.flatMap((table) => table.columns.map((column) => [column.id, column] as const)));

      return {
        ...diagram,
        relationships: (diagram.relationships as ProjectRelationshipWithOptionalLabels[]).map((relationship) => {
          const foreignKeyTable = relationship.foreignKeyTable ?? tablesById.get(relationship.foreignKeyTableId);
          const referencedTable = relationship.referencedTable ?? tablesById.get(relationship.referencedTableId);
          const foreignKeyColumn = relationship.foreignKeyColumn ?? columnsById.get(relationship.foreignKeyColumnId);
          const referencedColumn = relationship.referencedColumn ?? columnsById.get(relationship.referencedColumnId);

          return {
            ...relationship,
            foreignKeyTable: {
              id: relationship.foreignKeyTableId,
              name: foreignKeyTable?.name ?? "",
              displayName: foreignKeyTable?.displayName ?? null,
            },
            foreignKeyColumn: {
              id: relationship.foreignKeyColumnId,
              name: foreignKeyColumn?.name ?? "",
            },
            referencedTable: {
              id: relationship.referencedTableId,
              name: referencedTable?.name ?? "",
              displayName: referencedTable?.displayName ?? null,
            },
            referencedColumn: {
              id: relationship.referencedColumnId,
              name: referencedColumn?.name ?? "",
            },
          };
        }),
      };
    }),
  };
}

async function preloadSmallSelectedFolderErd({
  folders,
  projectId,
  query,
  userId,
}: {
  folders: ProjectFolder[];
  projectId: string;
  query: ProjectDetailQuery;
  userId: string;
}) {
  const selectedFolder = folders.find((folder) => folder.id === query.folderId) ?? folders[0] ?? null;

  if (!selectedFolder || !shouldEagerLoadFolderErd(selectedFolder)) {
    return folders;
  }

  const { folder } = await getFolderErdForUser(projectId, selectedFolder.id, userId);
  const hydratedFolder = hydrateFolderRelationshipLabels(folder as unknown as ProjectFolder);

  return folders.map((currentFolder) => (currentFolder.id === hydratedFolder.id ? hydratedFolder : currentFolder));
}

function getProjectLatestUpdatedAt(project: {
  updatedAt: Date;
  folders: ProjectFolder[];
}) {
  let latest = project.updatedAt.getTime();
  const includeLatest = (value: Date | string | null | undefined) => {
    const date = value instanceof Date ? value : new Date(value ?? "");

    if (Number.isFinite(date.getTime())) {
      latest = Math.max(latest, date.getTime());
    }
  };

  for (const folder of project.folders) {
    includeLatest(folder.updatedAt);
    includeLatest(folder.latestUpdatedAt);

    for (const diagram of folder.diagrams) {
      includeLatest(diagram.updatedAt);

      for (const table of diagram.tables) {
        includeLatest(table.updatedAt);

        for (const column of table.columns) {
          includeLatest(column.updatedAt);
        }
      }
    }
  }

  return new Date(latest);
}

function toPlaceholderColumn(column: {
  id: string;
  name: string;
  updatedAt: Date;
}, updatedAt: Date): ProjectColumn {
  return {
    id: column.id,
    name: column.name,
    displayName: null,
    type: "",
    length: null,
    precision: null,
    scale: null,
    updatedAt: column.updatedAt ?? updatedAt,
    notNull: false,
    defaultValue: null,
    description: null,
    isPrimaryKey: false,
    isUnique: false,
    isIndexed: false,
  };
}

function toFolderShell(folder: {
  id: string;
  name: string;
  description: string | null;
  updatedAt: Date;
  latestUpdatedAt: Date;
  latestUpdatedBy: {
    name: string;
    email: string;
  } | null;
  diagrams: {
    id: string;
    name: string;
    description: string | null;
    updatedAt: Date;
    updatedBy: {
      name: string;
      email: string;
    } | null;
    _count: {
      tables: number;
      relationships: number;
    };
    tables: {
      id: string;
      name: string;
      displayName: string | null;
      updatedAt: Date;
      columns?: {
        id: string;
        name: string;
        updatedAt: Date;
      }[];
      _count: {
        columns: number;
        foreignKeys: number;
        references: number;
      };
    }[];
    textNotes?: ProjectTextNote[];
  }[];
  _count: {
    diagrams: number;
  };
}): ProjectFolder {
  return {
    id: folder.id,
    name: folder.name,
    description: folder.description,
    updatedAt: folder.updatedAt,
    latestUpdatedAt: folder.latestUpdatedAt,
    latestUpdatedBy: folder.latestUpdatedBy,
    isErdLoaded: false,
    _count: folder._count,
    diagrams: folder.diagrams.map((diagram) => ({
      id: diagram.id,
      name: diagram.name,
      description: diagram.description,
      updatedAt: diagram.updatedAt,
      updatedBy: diagram.updatedBy,
      _count: diagram._count,
      relationships: [],
      textNotes: diagram.textNotes ?? [],
      tables: diagram.tables.map((table) => ({
        id: table.id,
        name: table.name,
        displayName: table.displayName,
        secondaryName: null,
        description: null,
        updatedAt: table.updatedAt,
        positionX: 0,
        positionY: 0,
        width: 0,
        height: 0,
        columns: table.columns?.map((column) => toPlaceholderColumn(column, diagram.updatedAt)) ?? [],
        constraints: [],
        clickhouseOrderByKeys: [],
        _count: table._count,
      })),
    })),
  };
}

function getShareModel({
  project,
  query,
}: {
  project: {
    id: string;
    isShareEnabled: boolean;
    members: ProjectMember[];
    shareToken: string;
  };
  query: ProjectDetailQuery;
}) {
  const returnParams = new URLSearchParams();

  if (query.folderId) {
    returnParams.set("folderId", query.folderId);
  }

  if (query.search) {
    returnParams.set("search", query.search);
  }

  return {
    currentMembers: project.members.map((member) => ({
      id: member.id,
      image: member.user.image,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
    })),
    shareSettings: {
      isShareEnabled: project.isShareEnabled,
      shareToken: project.shareToken,
    },
    returnTo: `/projects/${project.id}${returnParams.toString() ? `?${returnParams.toString()}` : ""}`,
  };
}

export async function getProjectDetailPageData({
  projectId,
  query,
  userId,
}: {
  projectId: string;
  query: ProjectDetailQuery;
  userId: string;
}) {
  const [{ project, role }, projects, constraintNamingRules] = await Promise.all([
    getProjectOverviewForUser(projectId, userId),
    listProjectOptionsForUser(userId),
    prisma.projectConstraintNamingRule.findMany({
      where: {
        projectId,
      },
      orderBy: {
        type: "asc",
      },
      select: {
        format: true,
        prefix: true,
        separator: true,
        type: true,
      },
    }),
  ]);
  const canEdit = canEditProjectData(role);
  const folderShells = project.folders.map(toFolderShell);
  const folders = await preloadSmallSelectedFolderErd({
    folders: folderShells,
    projectId,
    query,
    userId,
  });
  const members = project.members as ProjectMember[];
  const searchKeyword = query.search?.trim() ?? "";
  const latestUpdatedAt = getProjectLatestUpdatedAt({
    updatedAt: project.updatedAt,
    folders,
  });
  const latestUpdatedAtText = formatDashboardDateTime(latestUpdatedAt);

  return {
    canEdit,
    constraintNamingRules,
    folders,
    latestUpdatedAtText,
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      dbmsType: project.dbmsType as DbmsType,
    },
    projectOptions: projects.map((projectItem) => ({
      id: projectItem.id,
      name: projectItem.name,
      dbmsType: projectItem.dbmsType,
      role: projectItem.members[0]?.role as ProjectRole | undefined,
    })),
    role: role as ProjectRole,
    searchKeyword,
    share: getShareModel({
      project: {
        id: project.id,
        isShareEnabled: project.isShareEnabled,
        members,
        shareToken: project.shareToken,
      },
      query,
    }),
  };
}

export async function getSharedProjectDetailPageData({
  query,
  shareToken,
}: {
  query: ProjectDetailQuery;
  shareToken: string;
}) {
  const [sharedProject, constraintNamingRules] = await Promise.all([
    getSharedProjectOverview(shareToken),
    prisma.projectConstraintNamingRule.findMany({
      where: {
        project: {
          shareToken,
          isShareEnabled: true,
        },
      },
      orderBy: {
        type: "asc",
      },
      select: {
        format: true,
        prefix: true,
        separator: true,
        type: true,
      },
    }),
  ]);

  if (!sharedProject) {
    return null;
  }

  const { project } = sharedProject;
  const folders = project.folders.map(toFolderShell);
  const latestUpdatedAt = getProjectLatestUpdatedAt({
    updatedAt: project.updatedAt,
    folders,
  });

  return {
    canEdit: false,
    constraintNamingRules,
    folders,
    latestUpdatedAtText: formatDashboardDateTime(latestUpdatedAt),
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      dbmsType: project.dbmsType as DbmsType,
    },
    searchKeyword: query.search?.trim() ?? "",
  };
}

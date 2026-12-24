import { Prisma, ProjectChangeActionType, ProjectChangeTargetType, ProjectRole } from "@prisma/client";

import { isProjectChangeHistorySchemaMissing } from "@/lib/change-history/errors";
import { prisma } from "@/lib/db/prisma";
import { decryptUserPii } from "@/lib/security/user-pii-crypto.mjs";
import { requireProjectChangeHistoryAccess } from "@/server/projects/permissions";

type ProjectChangeLogClient = Prisma.TransactionClient | typeof prisma;

export type ProjectChangeLogInput = {
  projectId: string;
  actorId?: string | null;
  targetType: ProjectChangeTargetType;
  targetId?: string | null;
  targetName: string;
  actionType: ProjectChangeActionType;
  summary: string;
  before?: Prisma.InputJsonValue | null;
  after?: Prisma.InputJsonValue | null;
};

export type ProjectChangeHistoryFilters = {
  actorId?: string;
  targetType?: ProjectChangeTargetType;
  actionType?: ProjectChangeActionType;
  from?: Date;
  to?: Date;
  take?: number;
  cursor?: string;
};

function decryptActorEmail<Actor extends { emailEncrypted: string | null }>(actor: Actor) {
  const { emailEncrypted, ...rest } = actor;

  return {
    ...rest,
    email: emailEncrypted ? decryptUserPii(emailEncrypted) : "",
  };
}

function mapChangeLogActor<Log extends { actor: ({ emailEncrypted: string | null } & Record<string, unknown>) | null }>(
  log: Log,
) {
  return {
    ...log,
    actor: log.actor ? decryptActorEmail(log.actor) : null,
  };
}

export async function createProjectChangeLog(tx: ProjectChangeLogClient, input: ProjectChangeLogInput) {
  try {
    return await tx.projectChangeLog.create({
      data: {
        projectId: input.projectId,
        actorId: input.actorId ?? null,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        targetName: input.targetName,
        actionType: input.actionType,
        summary: input.summary,
        before: input.before ?? Prisma.JsonNull,
        after: input.after ?? Prisma.JsonNull,
      },
    });
  } catch (error) {
    if (isProjectChangeHistorySchemaMissing(error)) {
      return null;
    }

    throw error;
  }
}

export async function listRecentProjectChangeLogs(projectId: string, userId: string, take = 10) {
  await requireProjectChangeHistoryAccess(projectId, userId);

  try {
    // 전체 변경 이력 페이지와 동일한 최신 목록을 보여주기 위해 이동/크기 조절 이력도 제외하지 않고 함께 조회한다.
    const logs = await prisma.projectChangeLog.findMany({
      where: {
        projectId,
      },
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            emailEncrypted: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take,
    });

    return logs.map(mapChangeLogActor);
  } catch (error) {
    if (isProjectChangeHistorySchemaMissing(error)) {
      return [];
    }

    throw error;
  }
}

export async function listLatestDashboardChangeLogSummaries(userId: string) {
  try {
    const logs = await prisma.projectChangeLog.findMany({
      where: {
        actorId: userId,
        project: {
          members: {
            some: {
              userId,
              role: {
                in: [ProjectRole.OWNER, ProjectRole.EDITOR],
              },
            },
          },
        },
      },
      distinct: ["projectId"],
      orderBy: [
        {
          projectId: "asc",
        },
        {
          createdAt: "desc",
        },
      ],
      select: {
        projectId: true,
        summary: true,
      },
    });

    return new Map(logs.map((log) => [log.projectId, log.summary]));
  } catch (error) {
    if (isProjectChangeHistorySchemaMissing(error)) {
      return new Map<string, string>();
    }

    throw error;
  }
}

export async function listProjectChangeLogs(projectId: string, userId: string, filters: ProjectChangeHistoryFilters = {}) {
  await requireProjectChangeHistoryAccess(projectId, userId);

  const take = Math.min(Math.max(filters.take ?? 30, 1), 100);
  const where: Prisma.ProjectChangeLogWhereInput = {
    projectId,
    ...(filters.actorId ? { actorId: filters.actorId } : {}),
    ...(filters.targetType ? { targetType: filters.targetType } : {}),
    ...(filters.actionType ? { actionType: filters.actionType } : {}),
    ...(filters.from || filters.to
      ? {
          createdAt: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lte: filters.to } : {}),
          },
        }
      : {}),
  };

  try {
    const logs = await prisma.projectChangeLog.findMany({
      where,
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            emailEncrypted: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      ...(filters.cursor
        ? {
            cursor: {
              id: filters.cursor,
            },
            skip: 1,
          }
        : {}),
      take,
    });

    return logs.map(mapChangeLogActor);
  } catch (error) {
    if (isProjectChangeHistorySchemaMissing(error)) {
      return [];
    }

    throw error;
  }
}

export async function getProjectChangeHistoryFilterOptions(projectId: string, userId: string) {
  await requireProjectChangeHistoryAccess(projectId, userId);

  try {
    const actors = await prisma.user.findMany({
      where: {
        projectChangeLogs: {
          some: {
            projectId,
          },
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
        emailEncrypted: true,
      },
    });

    return {
      actors: actors.map(decryptActorEmail),
      actionTypes: Object.values(ProjectChangeActionType),
      targetTypes: Object.values(ProjectChangeTargetType),
    };
  } catch (error) {
    if (isProjectChangeHistorySchemaMissing(error)) {
      return {
        actors: [],
        actionTypes: Object.values(ProjectChangeActionType),
        targetTypes: Object.values(ProjectChangeTargetType),
      };
    }

    throw error;
  }
}

export { ProjectChangeActionType, ProjectChangeTargetType };

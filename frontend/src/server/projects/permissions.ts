import type { DbmsType, ProjectRole } from "@prisma/client";
import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { shouldInvalidateSessionForPasswordChange } from "@/lib/auth/session-validity";
import { prisma } from "@/lib/db/prisma";

export class PermissionError extends Error {
  constructor(message = "권한이 없습니다.") {
    super(message);
    this.name = "PermissionError";
  }
}

export function canManageProject(role: ProjectRole) {
  return role === "OWNER";
}

export function canEditProjectData(role: ProjectRole) {
  return role === "OWNER" || role === "EDITOR";
}

export function canViewProjectChangeHistory(role: ProjectRole) {
  return role === "OWNER" || role === "EDITOR";
}

export async function getProjectMembership(projectId: string, userId: string) {
  // 소프트 삭제된 프로젝트는 일반 멤버 조회·편집 접근에서 즉시 차단한다.
  return prisma.projectMember.findFirst({
    where: {
      projectId,
      userId,
      project: {
        deletedAt: null,
      },
    },
  });
}

export async function requireDeletedProjectOwner(projectId: string, userId: string) {
  const membership = await prisma.projectMember.findFirst({
    where: {
      projectId,
      userId,
      project: {
        deletedAt: {
          not: null,
        },
      },
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!membership) {
    throw new PermissionError("휴지통에서 해당 프로젝트를 찾을 수 없습니다.");
  }

  if (!canManageProject(membership.role)) {
    throw new PermissionError("휴지통 프로젝트 복구 및 영구 삭제는 소유자만 할 수 있습니다.");
  }

  return membership;
}

export async function requireProjectRole(projectId: string, userId: string) {
  const membership = await getProjectMembership(projectId, userId);

  if (!membership) {
    throw new PermissionError("프로젝트에 접근할 수 없습니다.");
  }

  return membership.role;
}

export async function getApiProjectUserId(request: NextRequest, projectId: string) {
  const access = await getApiProjectAccess(request, projectId);

  return access?.userId ?? null;
}

export async function getApiProjectAccess(request: NextRequest, projectId: string) {
  const token = await getToken({ req: request });
  const userId = token?.id ? String(token.id) : null;

  if (!userId) {
    return null;
  }

  const rows = await prisma.$queryRaw<{ dbmsType: DbmsType | null; passwordChangedAt: Date | null; role: ProjectRole | null }[]>`
    SELECT u."passwordChangedAt", pm.role, p."dbmsType"
    FROM "User" u
    LEFT JOIN "ProjectMember" pm
      ON pm."userId" = u.id
      AND pm."projectId" = ${projectId}
    LEFT JOIN "Project" p
      ON p.id = pm."projectId"
      AND p."deletedAt" IS NULL
    WHERE u.id = ${userId}
    LIMIT 1
  `;
  const row = rows[0];

  if (!row || shouldInvalidateSessionForPasswordChange(row.passwordChangedAt, token?.iat)) {
    return null;
  }

  if (!row.role || !row.dbmsType) {
    throw new PermissionError("프로젝트에 접근할 수 없습니다.");
  }

  return {
    dbmsType: row.dbmsType,
    role: row.role,
    userId,
  };
}

export async function requireProjectOwner(projectId: string, userId: string) {
  const role = await requireProjectRole(projectId, userId);

  if (!canManageProject(role)) {
    throw new PermissionError("프로젝트 설정과 멤버 관리는 소유자만 할 수 있습니다.");
  }

  return role;
}

export async function requireProjectEditor(projectId: string, userId: string) {
  const role = await requireProjectRole(projectId, userId);

  if (!canEditProjectData(role)) {
    throw new PermissionError("읽기 전용 사용자는 프로젝트 데이터를 수정할 수 없습니다.");
  }

  return role;
}

export async function requireProjectChangeHistoryAccess(projectId: string, userId: string) {
  const role = await requireProjectRole(projectId, userId);

  if (!canViewProjectChangeHistory(role)) {
    throw new PermissionError("읽기 전용 사용자는 프로젝트 변경 이력을 볼 수 없습니다.");
  }

  return role;
}

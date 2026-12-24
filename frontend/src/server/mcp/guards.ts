import type { DbmsType, ProjectRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { canMcpScopeWrite } from "@/lib/mcp/api-key";
import { canEditProjectData } from "@/server/projects/permissions";
import type { AuthenticatedMcpPrincipal } from "@/server/mcp/api-keys";

export class McpToolError extends Error {
  code: string;

  constructor(message: string, code = "MCP_TOOL_ERROR") {
    super(message);
    this.name = "McpToolError";
    this.code = code;
  }
}

export type ActiveFolderEditLockInfo = {
  isLockedByOther: boolean;
  isLockedBySelf: boolean;
  editorName: string | null;
  editingTargetLabel: string | null;
  expiresAt: string | null;
};

/**
 * 쓰기 도구를 호출하기 전에 현재 MCP API 키의 권한 범위가 READ_WRITE인지 확인한다.
 */
export function assertMcpWriteAllowed(principal: AuthenticatedMcpPrincipal): void {
  if (!canMcpScopeWrite(principal.scope)) {
    throw new McpToolError(
      "읽기 전용 MCP API 키로는 ERD를 수정할 수 없습니다. 읽기+쓰기 권한의 키를 발급해 연결해 주세요.",
      "MCP_READ_ONLY_KEY",
    );
  }
}

/**
 * MCP 변경 이력의 출처를 웹 UI 편집과 즉시 구분할 수 있도록 `[MCP]` 접두사를 부여한다.
 */
export function formatMcpChangeSummary(summary: string): string {
  const trimmed = summary.trim();
  if (trimmed.startsWith("[MCP]")) {
    return trimmed;
  }

  return `[MCP] ${trimmed}`;
}

/**
 * 키 소유 계정이 해당 프로젝트에 접근(OWNER 또는 EDITOR)할 수 있는지 확인한다.
 * 소프트 삭제된 프로젝트는 휴지통 상태이므로 접근을 차단한다.
 */
export async function requireMcpProjectAccess(
  projectId: string,
  userId: string,
): Promise<{
  project: { id: string; name: string; description: string | null; dbmsType: DbmsType };
  role: ProjectRole;
}> {
  const membership = await prisma.projectMember.findFirst({
    where: {
      projectId,
      userId,
      project: {
        deletedAt: null,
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
        },
      },
    },
  });

  if (!membership) {
    throw new McpToolError("접근 가능한 프로젝트를 찾을 수 없습니다. 프로젝트 ID와 계정 권한을 확인해 주세요.", "PROJECT_NOT_FOUND");
  }

  if (!canEditProjectData(membership.role)) {
    throw new McpToolError("프로젝트에 대한 편집 권한이 없습니다.", "PROJECT_FORBIDDEN");
  }

  return {
    project: membership.project,
    role: membership.role,
  };
}

/**
 * 업무 폴더의 현재 활성 편집 잠금 상태를 조회한다.
 * 다른 사용자가 편집 중인지 LLM이 사전에 파악할 수 있도록 조회 결과에도 함께 내려준다.
 */
export async function getActiveFolderEditLock(
  projectId: string,
  folderId: string,
  viewerUserId: string,
  now = new Date(),
): Promise<ActiveFolderEditLockInfo> {
  const activeLocks = await prisma.projectPresence.findMany({
    where: {
      projectId,
      folderId,
      editingTargetType: {
        not: null,
      },
      editLockExpiresAt: {
        gte: now,
      },
    },
    orderBy: {
      editLockExpiresAt: "desc",
    },
    select: {
      userId: true,
      editingTargetLabel: true,
      editLockExpiresAt: true,
      user: {
        select: {
          name: true,
        },
      },
    },
  });

  const otherLock = activeLocks.find((lock) => lock.userId !== viewerUserId);
  if (otherLock) {
    return {
      isLockedByOther: true,
      isLockedBySelf: false,
      editorName: otherLock.user?.name ?? "다른 사용자",
      editingTargetLabel: otherLock.editingTargetLabel ?? null,
      expiresAt: otherLock.editLockExpiresAt ? otherLock.editLockExpiresAt.toISOString() : null,
    };
  }

  const selfLock = activeLocks.find((lock) => lock.userId === viewerUserId);
  if (selfLock) {
    return {
      isLockedByOther: false,
      isLockedBySelf: true,
      editorName: selfLock.user?.name ?? null,
      editingTargetLabel: selfLock.editingTargetLabel ?? null,
      expiresAt: selfLock.editLockExpiresAt ? selfLock.editLockExpiresAt.toISOString() : null,
    };
  }

  return {
    isLockedByOther: false,
    isLockedBySelf: false,
    editorName: null,
    editingTargetLabel: null,
    expiresAt: null,
  };
}

/**
 * 다른 사용자가 해당 업무 폴더를 웹 편집기에서 편집 중인 경우 MCP 쓰기 작업을 차단한다.
 * 본인(키 소유자 자신)이 열어둔 편집 잠금은 본인 작업의 연장으로 허용한다.
 */
export async function assertNoOtherUserFolderEditLock(
  projectId: string,
  folderId: string,
  userId: string,
): Promise<void> {
  const lock = await getActiveFolderEditLock(projectId, folderId, userId);

  if (!lock.isLockedByOther) {
    return;
  }

  const targetSuffix = lock.editingTargetLabel ? ` (${lock.editingTargetLabel})` : "";
  const expiresSuffix = lock.expiresAt ? ` 잠금 만료 예정: ${lock.expiresAt}` : "";
  throw new McpToolError(
    `현재 ${lock.editorName ?? "다른 사용자"}님이 이 업무 폴더를 편집 중${targetSuffix}이어서 MCP로 수정할 수 없습니다. 편집 종료 또는 잠금 해제 후 다시 시도해 주세요.${expiresSuffix}`,
    "FOLDER_EDIT_LOCKED_BY_OTHER",
  );
}

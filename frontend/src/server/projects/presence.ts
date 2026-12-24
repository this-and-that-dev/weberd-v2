import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { requireProjectRole } from "@/server/projects/permissions";

export type ProjectPresencePayload = {
  diagramId?: string | null;
  editingTargetId?: string | null;
  editingTargetLabel?: string | null;
  editingTargetType?: string | null;
  folderId?: string | null;
  route?: string | null;
  viewLabel?: string | null;
};

export type ProjectPresenceParticipant = {
  displayName: string;
  editLockExpiresAt: string | null;
  editLockToken: string | null;
  editingTargetId: string | null;
  editingTargetLabel: string | null;
  editingTargetType: string | null;
  folderId: string | null;
  image: string | null;
  isCurrentViewer: boolean;
  lastSeenAt: string;
  route: string;
  viewLabel: string;
};

export type ProjectPresenceSnapshot = {
  currentFolder: ProjectPresenceParticipant[];
  folderEditLock: ProjectPresenceParticipant | null;
  folderEditLocks: ProjectPresenceParticipant[];
  participants: ProjectPresenceParticipant[];
};

type MemberPresenceAccess = {
  skipProjectRoleCheck?: boolean;
};

const presenceTtlMs = 10 * 60_000;
const editLockLeaseMs = 10 * 60_000;
const anonymousPresenceCookiePrefix = "weberd-presence";
const guestNameCandidates = [
  "하늘",
  "나무",
  "바다",
  "구름",
  "별빛",
  "노을",
  "새벽",
  "달빛",
  "여울",
  "이슬",
  "숲길",
  "햇살",
];

export async function updateMemberProjectPresence(
  projectId: string,
  userId: string,
  payload: ProjectPresencePayload,
  access?: MemberPresenceAccess,
) {
  if (!access?.skipProjectRoleCheck) {
    await requireProjectRole(projectId, userId);
  }

  const normalizedPayload = normalizePresencePayload(payload);
  const now = new Date();
  const existingPresence = await prisma.projectPresence.findUnique({
    select: {
      editLockExpiresAt: true,
      editLockToken: true,
      editingTargetId: true,
      editingTargetLabel: true,
      editingTargetType: true,
      folderId: true,
    },
    where: {
      projectId_userId: {
        projectId,
        userId,
      },
    },
  });
  const editLockData = getNextEditLockData(normalizedPayload, existingPresence, now);

  return prisma.projectPresence.upsert({
    create: {
      ...normalizedPayload,
      ...editLockData,
      projectId,
      userId,
    },
    update: {
      ...normalizedPayload,
      ...editLockData,
      anonymousLabel: null,
      anonymousViewerId: null,
      lastSeenAt: now,
    },
    where: {
      projectId_userId: {
        projectId,
        userId,
      },
    },
  });
}

export async function deleteMemberProjectPresence(projectId: string, userId: string, access?: MemberPresenceAccess) {
  if (!access?.skipProjectRoleCheck) {
    await requireProjectRole(projectId, userId);
  }

  const now = new Date();
  const activeEditLockWhere = {
    where: {
      projectId,
      userId,
      editingTargetType: {
        not: null,
      },
      editLockExpiresAt: { gte: now },
    },
  };
  const activeEditLock = await prisma.projectPresence.findFirst({
    select: {
      id: true,
    },
    ...activeEditLockWhere,
  });

  if (!activeEditLock) {
    await prisma.projectPresence.deleteMany({
      where: {
        projectId,
        userId,
      },
    });
    return;
  }

  const leavePresenceData = {
    lastSeenAt: now,
    route: "/projects",
    viewLabel: "프로젝트 화면",
  };

  await prisma.projectPresence.updateMany({
    data: leavePresenceData,
    where: {
      id: activeEditLock.id,
    },
  });
}

export async function updateSharedProjectPresence(shareToken: string, payload: ProjectPresencePayload) {
  const project = await prisma.project.findFirst({
    select: {
      id: true,
    },
    where: {
      isShareEnabled: true,
      shareToken,
    },
  });

  if (!project) {
    return null;
  }

  const anonymousViewerId = await getAnonymousViewerId(project.id);
  const anonymousLabel = await getAnonymousViewerLabel(project.id, anonymousViewerId);

  await prisma.projectPresence.upsert({
    create: {
      ...normalizePresencePayload(payload),
      anonymousLabel,
      anonymousViewerId,
      projectId: project.id,
    },
    update: {
      ...normalizePresencePayload(payload),
      anonymousLabel,
      lastSeenAt: new Date(),
    },
    where: {
      projectId_anonymousViewerId: {
        anonymousViewerId,
        projectId: project.id,
      },
    },
  });

  return {
    anonymousViewerId,
    projectId: project.id,
  };
}

export async function deleteSharedProjectPresence(shareToken: string) {
  const project = await prisma.project.findFirst({
    select: {
      id: true,
    },
    where: {
      isShareEnabled: true,
      shareToken,
    },
  });

  if (!project) {
    return false;
  }

  const anonymousViewerId = await readAnonymousViewerId(project.id);

  if (!anonymousViewerId) {
    return true;
  }

  await prisma.projectPresence.deleteMany({
    where: {
      anonymousViewerId,
      projectId: project.id,
    },
  });

  return true;
}

export async function getMemberProjectPresence(
  projectId: string,
  userId: string,
  folderId?: string | null,
  access?: MemberPresenceAccess,
) {
  if (!access?.skipProjectRoleCheck) {
    await requireProjectRole(projectId, userId);
  }

  return getProjectPresenceSnapshot(projectId, { folderId, viewerUserId: userId });
}

export async function releaseMemberFolderEditLock(
  projectId: string,
  userId: string,
  folderId: string,
  access?: MemberPresenceAccess,
) {
  if (!access?.skipProjectRoleCheck) {
    await requireProjectRole(projectId, userId);
  }

  await prisma.projectPresence.update({
    data: {
      editLockExpiresAt: null,
      editLockToken: null,
      editingTargetId: null,
      editingTargetLabel: null,
      editingTargetType: null,
    },
    where: {
      projectId_userId: {
        projectId,
        userId,
      },
      folderId,
    },
  });
}

export async function validateMemberFolderEditLockToken(
  projectId: string,
  userId: string,
  folderId: string,
  editLockToken: string | null | undefined,
) {
  const normalizedToken = editLockToken?.trim();
  const now = new Date();

  if (normalizedToken) {
    const activeLock = await prisma.projectPresence.findFirst({
      select: {
        id: true,
      },
      where: {
        editLockExpiresAt: { gte: now },
        editLockToken: normalizedToken,
        editingTargetType: {
          not: null,
        },
        folderId,
        projectId,
        userId,
      },
    });

    return Boolean(activeLock);
  }

  const expiredSelfEditLock = await prisma.projectPresence.findFirst({
    select: {
      id: true,
    },
    where: {
      editLockExpiresAt: { lt: now },
      editingTargetType: {
        not: null,
      },
      folderId,
      projectId,
      userId,
    },
  });

  if (expiredSelfEditLock) {
    return false;
  }

  const activeOtherEditLock = await prisma.projectPresence.findFirst({
    select: {
      id: true,
    },
    where: {
      editLockExpiresAt: { gte: now },
      editingTargetType: {
        not: null,
      },
      folderId,
      projectId,
      userId: {
        not: userId,
      },
    },
  });

  if (activeOtherEditLock) {
    return false;
  }

  const activeSelfEditLock = await prisma.projectPresence.findFirst({
    select: {
      id: true,
    },
    where: {
      editLockExpiresAt: { gte: now },
      editingTargetType: {
        not: null,
      },
      folderId,
      projectId,
      userId,
    },
  });

  if (activeSelfEditLock) {
    return true;
  }

  await claimMemberFolderEditLock(projectId, userId, folderId, now);

  return true;
}

export async function getSharedProjectPresence(shareToken: string, folderId?: string | null) {
  const project = await prisma.project.findFirst({
    select: {
      id: true,
    },
    where: {
      isShareEnabled: true,
      shareToken,
    },
  });

  if (!project) {
    return null;
  }

  const anonymousViewerId = await readAnonymousViewerId(project.id);

  return getProjectPresenceSnapshot(project.id, { folderId, viewerAnonymousId: anonymousViewerId });
}

async function getProjectPresenceSnapshot(
  projectId: string,
  viewer: { folderId?: string | null; viewerAnonymousId?: string | null; viewerUserId?: string | null },
): Promise<ProjectPresenceSnapshot> {
  const cutoff = new Date(Date.now() - presenceTtlMs);
  const rows = await prisma.projectPresence.findMany({
    orderBy: [{ lastSeenAt: "desc" }],
    select: {
      anonymousLabel: true,
      anonymousViewerId: true,
      editLockExpiresAt: true,
      editLockToken: true,
      editingTargetId: true,
      editingTargetLabel: true,
      editingTargetType: true,
      folderId: true,
      lastSeenAt: true,
      route: true,
      user: {
        select: {
          id: true,
          image: true,
          name: true,
        },
      },
      userId: true,
      viewLabel: true,
    },
    where: {
      OR: [
        { lastSeenAt: { gte: cutoff } },
        { editLockExpiresAt: { gte: new Date() } },
      ],
      projectId,
    },
  });

  const notCurrentViewer = rows.filter((row) => {
    if (viewer.viewerUserId && row.userId === viewer.viewerUserId) {
      return false;
    }

    if (viewer.viewerAnonymousId && row.anonymousViewerId === viewer.viewerAnonymousId) {
      return false;
    }

    return true;
  });

  const toParticipant = (row: (typeof rows)[number]) => ({
    displayName: row.user?.name || row.anonymousLabel || "게스트",
    editLockExpiresAt: row.editLockExpiresAt?.toISOString() ?? null,
    editLockToken: isCurrentPresenceRow(row, viewer) ? row.editLockToken : null,
    editingTargetId: row.editingTargetId,
    editingTargetLabel: row.editingTargetLabel,
    editingTargetType: row.editingTargetType,
    folderId: row.folderId,
    image: row.user?.image ?? null,
    isCurrentViewer: isCurrentPresenceRow(row, viewer),
    lastSeenAt: row.lastSeenAt.toISOString(),
    route: row.route,
    viewLabel: row.viewLabel,
  });
  const participants = notCurrentViewer.map(toParticipant);
  const currentFolder = viewer.folderId
    ? participants.filter((participant) => participant.folderId === viewer.folderId)
    : [];
  const allCurrentFolder = viewer.folderId
    ? rows.map(toParticipant).filter((participant) => participant.folderId === viewer.folderId)
    : [];
  const folderEditLock =
    allCurrentFolder.find((participant) => isActiveEditLockParticipant(participant) && !participant.isCurrentViewer)
      ?? allCurrentFolder.find((participant) => isActiveEditLockParticipant(participant))
      ?? null;
  const folderEditLocks = rows.map(toParticipant).filter(isActiveEditLockParticipant);

  return {
    currentFolder,
    folderEditLock,
    folderEditLocks,
    participants,
  };
}

function getNextEditLockData(
  payload: ReturnType<typeof normalizePresencePayload>,
  existingPresence: {
    editLockExpiresAt: Date | null;
    editLockToken: string | null;
    editingTargetId: string | null;
    editingTargetLabel: string | null;
    editingTargetType: string | null;
    folderId: string | null;
  } | null,
  now: Date,
) {
  const hasNextEditingTarget = Boolean(payload.folderId && payload.editingTargetType && payload.editingTargetId);
  const hasActiveExistingLock = Boolean(
    existingPresence?.folderId &&
    existingPresence.editingTargetType &&
    existingPresence.editLockExpiresAt &&
    existingPresence.editLockExpiresAt >= now,
  );

  if (hasNextEditingTarget) {
    const isSameEditLockTarget = Boolean(
      existingPresence?.editingTargetType &&
      existingPresence?.folderId === payload.folderId &&
      existingPresence?.editingTargetType === payload.editingTargetType &&
      existingPresence?.editingTargetId === payload.editingTargetId,
    );
    return {
      editLockExpiresAt: isSameEditLockTarget
        ? existingPresence?.editLockExpiresAt ?? null
        : new Date(now.getTime() + editLockLeaseMs),
      editLockToken: existingPresence?.editLockToken ?? randomUUID(),
      editingTargetId: payload.editingTargetId,
      editingTargetLabel: payload.editingTargetLabel,
      editingTargetType: payload.editingTargetType,
    };
  }

  if (hasActiveExistingLock) {
    return {
      editLockExpiresAt: existingPresence?.editLockExpiresAt ?? null,
      editLockToken: existingPresence?.editLockToken ?? null,
      editingTargetId: existingPresence?.editingTargetId ?? null,
      editingTargetLabel: existingPresence?.editingTargetLabel ?? null,
      editingTargetType: existingPresence?.editingTargetType ?? null,
      folderId: existingPresence?.folderId ?? payload.folderId,
    };
  }

  return {
    editLockExpiresAt: null,
    editLockToken: null,
    editingTargetId: null,
    editingTargetLabel: null,
    editingTargetType: null,
  };
}

async function claimMemberFolderEditLock(projectId: string, userId: string, folderId: string, now: Date) {
  await prisma.projectPresence.upsert({
    create: {
      editLockExpiresAt: new Date(now.getTime() + editLockLeaseMs),
      editLockToken: randomUUID(),
      editingTargetId: folderId,
      editingTargetLabel: "업무",
      editingTargetType: "FOLDER",
      folderId,
      projectId,
      route: `/projects/${projectId}`,
      userId,
      viewLabel: "프로젝트 화면",
    },
    update: {
      editLockExpiresAt: new Date(now.getTime() + editLockLeaseMs),
      editLockToken: randomUUID(),
      editingTargetId: folderId,
      editingTargetLabel: "업무",
      editingTargetType: "FOLDER",
      folderId,
      lastSeenAt: now,
      route: `/projects/${projectId}`,
      viewLabel: "프로젝트 화면",
    },
    where: {
      projectId_userId: {
        projectId,
        userId,
      },
    },
  });
}

function isCurrentPresenceRow(
  row: { anonymousViewerId: string | null; userId: string | null },
  viewer: { viewerAnonymousId?: string | null; viewerUserId?: string | null },
) {
  return Boolean(
    (viewer.viewerUserId && row.userId === viewer.viewerUserId)
      || (viewer.viewerAnonymousId && row.anonymousViewerId === viewer.viewerAnonymousId),
  );
}

function isActiveEditLockParticipant(participant: ProjectPresenceParticipant) {
  return Boolean(
    participant.editingTargetType &&
    participant.editLockExpiresAt &&
    new Date(participant.editLockExpiresAt).getTime() >= Date.now(),
  );
}

function normalizePresencePayload(payload: ProjectPresencePayload) {
  return {
    diagramId: normalizeOptionalString(payload.diagramId),
    editingTargetId: normalizeOptionalString(payload.editingTargetId),
    editingTargetLabel: normalizeOptionalString(payload.editingTargetLabel),
    editingTargetType: normalizeOptionalString(payload.editingTargetType),
    folderId: normalizeOptionalString(payload.folderId),
    route: normalizeRequiredString(payload.route, "/projects"),
    viewLabel: normalizeRequiredString(payload.viewLabel, "프로젝트 화면"),
  };
}

function normalizeOptionalString(value: string | null | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized.slice(0, 160) : null;
}

function normalizeRequiredString(value: string | null | undefined, fallback: string) {
  const normalized = value?.trim();
  return normalized ? normalized.slice(0, 160) : fallback;
}

async function getAnonymousViewerId(projectId: string) {
  const cookieStore = await cookies();
  const cookieName = getAnonymousViewerCookieName(projectId);
  const currentValue = cookieStore.get(cookieName)?.value;

  if (currentValue) {
    return currentValue;
  }

  const nextValue = randomUUID();
  cookieStore.set(cookieName, nextValue, {
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
    sameSite: "lax",
  });

  return nextValue;
}

async function readAnonymousViewerId(projectId: string) {
  const cookieStore = await cookies();
  return cookieStore.get(getAnonymousViewerCookieName(projectId))?.value ?? null;
}

function getAnonymousViewerCookieName(projectId: string) {
  return `${anonymousPresenceCookiePrefix}-${projectId}`;
}

async function getAnonymousViewerLabel(projectId: string, anonymousViewerId: string) {
  const existing = await prisma.projectPresence.findUnique({
    select: {
      anonymousLabel: true,
    },
    where: {
      projectId_anonymousViewerId: {
        anonymousViewerId,
        projectId,
      },
    },
  });

  if (existing?.anonymousLabel && !isLegacyAnonymousLabel(existing.anonymousLabel)) {
    return existing.anonymousLabel;
  }

  return `${getGuestName(anonymousViewerId)} · 게스트`;
}

function getGuestName(anonymousViewerId: string) {
  const index = Array.from(anonymousViewerId).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return guestNameCandidates[index % guestNameCandidates.length];
}

function isLegacyAnonymousLabel(label: string) {
  const legacyExternalViewerLabel = ["외부", "조" + "회자"].join(" ");
  return /^게스트 \d+$/.test(label) || label.includes(legacyExternalViewerLabel);
}

import { prisma } from "@/lib/db/prisma";

export type ProjectDiagnosticLogInput = {
  actorId?: string | null;
  category?: string | null;
  diagramId?: string | null;
  errorCode?: string | null;
  folderId?: string | null;
  level?: string | null;
  message?: string | null;
  operation?: string | null;
  projectId: string;
  targetId?: string | null;
  targetType?: string | null;
  urlPath?: string | null;
  userAgent?: string | null;
};

const repeatWindowMs = 60 * 60_000;

export async function recordProjectDiagnosticLog(input: ProjectDiagnosticLogInput) {
  const now = new Date();
  const normalized = {
    actorId: normalizeOptionalId(input.actorId),
    category: normalizeDiagnosticCode(input.category, "UNKNOWN") ?? "UNKNOWN",
    diagramId: normalizeOptionalId(input.diagramId),
    errorCode: normalizeDiagnosticCode(input.errorCode, "UNKNOWN"),
    folderId: normalizeOptionalId(input.folderId),
    level: normalizeDiagnosticLevel(input.level),
    message: sanitizeDiagnosticText(input.message, "오류 메시지가 제공되지 않았습니다.", 500) ?? "오류 메시지가 제공되지 않았습니다.",
    operation: normalizeDiagnosticCode(input.operation, "UNKNOWN_OPERATION") ?? "UNKNOWN_OPERATION",
    targetId: normalizeOptionalId(input.targetId),
    targetType: normalizeDiagnosticCode(input.targetType, null),
    urlPath: sanitizeUrlPath(input.urlPath),
    userAgent: sanitizeDiagnosticText(input.userAgent, null, 240),
  };
  const recentDuplicate = await prisma.projectDiagnosticLog.findFirst({
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
    },
    where: {
      category: normalized.category,
      errorCode: normalized.errorCode,
      folderId: normalized.folderId,
      message: normalized.message,
      operation: normalized.operation,
      projectId: input.projectId,
      targetId: normalized.targetId,
      targetType: normalized.targetType,
      updatedAt: {
        gte: new Date(now.getTime() - repeatWindowMs),
      },
    },
  });

  if (recentDuplicate) {
    return prisma.projectDiagnosticLog.update({
      data: {
        repeatCount: {
          increment: 1,
        },
        updatedAt: now,
      },
      where: {
        id: recentDuplicate.id,
      },
    });
  }

  return prisma.projectDiagnosticLog.create({
    data: {
      ...normalized,
      projectId: input.projectId,
    },
  });
}

export function sanitizeDiagnosticText(value: string | null | undefined, fallback: string | null, maxLength: number) {
  const normalized = value?.replace(/\s+/g, " ").trim();

  if (!normalized) {
    return fallback;
  }

  return normalized
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b\d{2,3}-?\d{3,4}-?\d{4}\b/g, "[phone]")
    .replace(/\b(session|token|cookie|password|authorization)\b[^ ]*/gi, "[redacted]")
    .slice(0, maxLength);
}

function normalizeDiagnosticLevel(value: string | null | undefined) {
  const normalized = value?.trim().toUpperCase();
  return normalized === "INFO" || normalized === "WARN" || normalized === "ERROR" ? normalized : "ERROR";
}

function normalizeDiagnosticCode(value: string | null | undefined, fallback: string | null) {
  const normalized = value?.trim().toUpperCase().replace(/[^A-Z0-9_:-]/g, "_");
  return normalized ? normalized.slice(0, 80) : fallback;
}

function normalizeOptionalId(value: string | null | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized.slice(0, 160) : null;
}

function sanitizeUrlPath(value: string | null | undefined) {
  const normalized = value?.trim();

  if (!normalized) {
    return null;
  }

  try {
    const url = normalized.startsWith("http")
      ? new URL(normalized)
      : new URL(normalized, "https://weberd.local");
    return url.pathname.slice(0, 240);
  } catch {
    return normalized.split("?")[0]?.slice(0, 240) ?? null;
  }
}

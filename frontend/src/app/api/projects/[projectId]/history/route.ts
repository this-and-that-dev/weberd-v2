import { ProjectChangeActionType, ProjectChangeTargetType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { requireUser } from "@/server/auth/session";
import { listProjectChangeLogs } from "@/server/projects/change-history";
import { PermissionError } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

const pageSize = 30;

export async function GET(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}/history`);
  const searchParams = request.nextUrl.searchParams;

  try {
    const logs = await listProjectChangeLogs(projectId, user.id, {
      actionType: parseActionType(searchParams.get("actionType") ?? undefined),
      actorId: searchParams.get("actorId") ?? undefined,
      cursor: searchParams.get("cursor") ?? undefined,
      from: parseDate(searchParams.get("from") ?? undefined, "start"),
      targetType: parseTargetType(searchParams.get("targetType") ?? undefined),
      to: parseDate(searchParams.get("to") ?? undefined, "end"),
      take: pageSize + 1,
    });
    const visibleLogs = logs.slice(0, pageSize);
    const nextCursor = logs.length > pageSize ? visibleLogs.at(-1)?.id ?? null : null;

    return NextResponse.json({
      items: visibleLogs.map((log) => ({
        ...log,
        createdAt: log.createdAt.toISOString(),
      })),
      nextCursor,
    });
  } catch (error) {
    if (error instanceof PermissionError) {
      return NextResponse.json({ message: error.message }, { status: 403 });
    }

    throw error;
  }
}

function parseTargetType(value?: string) {
  return Object.values(ProjectChangeTargetType).includes(value as ProjectChangeTargetType)
    ? (value as ProjectChangeTargetType)
    : undefined;
}

function parseActionType(value?: string) {
  return Object.values(ProjectChangeActionType).includes(value as ProjectChangeActionType)
    ? (value as ProjectChangeActionType)
    : undefined;
}

function parseDate(value: string | undefined, boundary: "start" | "end") {
  if (!value) {
    return undefined;
  }

  const date = new Date(`${value}T${boundary === "start" ? "00:00:00" : "23:59:59"}`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

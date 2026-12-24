import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { requireProjectRole } from "@/server/projects/permissions";
import { recordProjectDiagnosticLog } from "@/server/projects/diagnostics";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}`);
  await requireProjectRole(projectId, user.id);

  const payload = await request.json().catch(() => ({}));
  const input = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
  const log = await recordProjectDiagnosticLog({
    actorId: user.id,
    category: readOptionalString(input.category),
    diagramId: readOptionalString(input.diagramId),
    errorCode: readOptionalString(input.errorCode),
    folderId: readOptionalString(input.folderId),
    level: readOptionalString(input.level),
    message: readOptionalString(input.message),
    operation: readOptionalString(input.operation),
    projectId,
    targetId: readOptionalString(input.targetId),
    targetType: readOptionalString(input.targetType),
    urlPath: readOptionalString(input.urlPath) ?? request.nextUrl.pathname,
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json({
    id: log.id,
    ok: true,
  }, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function readOptionalString(value: unknown) {
  return typeof value === "string" ? value : null;
}

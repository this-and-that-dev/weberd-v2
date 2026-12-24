import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { listRecentProjectChangeLogs } from "@/server/projects/change-history";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}`);
  const items = await listRecentProjectChangeLogs(projectId, user.id, 10);

  return NextResponse.json({
    items: items.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
    })),
  });
}

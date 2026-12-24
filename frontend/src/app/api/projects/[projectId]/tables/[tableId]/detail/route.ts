import { NextRequest, NextResponse } from "next/server";
import { getProjectTableDetailForUser } from "@/server/projects/queries";
import { getApiProjectAccess } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    projectId: string;
    tableId: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { projectId, tableId } = await context.params;
  const projectAccess = await getApiProjectAccess(request, projectId);

  if (!projectAccess) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const { userId, ...access } = projectAccess;
  const { table } = await getProjectTableDetailForUser(projectId, tableId, userId, access);

  return NextResponse.json(
    { table },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

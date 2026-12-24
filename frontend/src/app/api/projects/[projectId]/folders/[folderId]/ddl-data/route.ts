import { NextRequest, NextResponse } from "next/server";
import { getFolderDdlExportTablesForUser } from "@/server/projects/queries";
import { getApiProjectAccess } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    folderId: string;
    projectId: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { folderId, projectId } = await context.params;
  const projectAccess = await getApiProjectAccess(request, projectId);

  if (!projectAccess) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const { userId, ...access } = projectAccess;
  const { tables } = await getFolderDdlExportTablesForUser(projectId, folderId, userId, access);

  return NextResponse.json(
    { tables },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

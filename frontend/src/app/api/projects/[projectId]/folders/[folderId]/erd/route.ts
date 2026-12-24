import { NextRequest, NextResponse } from "next/server";
import { getFolderErdForUser, getFolderErdVersionAndAccessForUser } from "@/server/projects/queries";
import { getApiProjectAccess } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    projectId: string;
    folderId: string;
  }>;
};

function toErdVersionEtag(version: string) {
  return `"${version}"`;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { projectId, folderId } = await context.params;
  const projectAccess = await getApiProjectAccess(request, projectId);

  if (!projectAccess) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const { userId, ...access } = projectAccess;
  const { erdVersion } = await getFolderErdVersionAndAccessForUser(projectId, folderId, userId, access);
  const etag = toErdVersionEtag(erdVersion);

  if (request.headers.get("If-None-Match") === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        "Cache-Control": "no-store",
        ETag: etag,
      },
    });
  }

  const { folder } = await getFolderErdForUser(projectId, folderId, userId, access);

  return NextResponse.json(
    {
      folder: {
        ...folder,
        erdVersion,
        isErdLoaded: true,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
        ETag: etag,
      },
    },
  );
}

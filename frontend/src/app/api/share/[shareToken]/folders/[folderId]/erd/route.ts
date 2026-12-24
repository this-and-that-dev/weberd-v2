import { NextResponse } from "next/server";
import { getSharedFolderErd, getSharedFolderErdVersion } from "@/server/projects/queries";

type RouteContext = {
  params: Promise<{
    folderId: string;
    shareToken: string;
  }>;
};

function toErdVersionEtag(version: string) {
  return `"${version}"`;
}

export async function GET(request: Request, context: RouteContext) {
  const { folderId, shareToken } = await context.params;
  const erdVersion = await getSharedFolderErdVersion(shareToken, folderId);

  if (!erdVersion) {
    return NextResponse.json({ message: "공유 링크에 접근할 수 없습니다." }, { status: 404 });
  }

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

  const data = await getSharedFolderErd(shareToken, folderId);

  if (!data) {
    return NextResponse.json({ message: "공유 링크에 접근할 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json(
    {
      folder: {
        ...data.folder,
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

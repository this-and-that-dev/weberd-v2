import { NextResponse } from "next/server";
import { searchSharedProject } from "@/server/projects/queries";

type RouteContext = {
  params: Promise<{
    shareToken: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { shareToken } = await context.params;
  const query = request.url ? new URL(request.url).searchParams.get("query") ?? "" : "";
  const groups = await searchSharedProject(shareToken, query);

  if (!groups) {
    return NextResponse.json(
      {
        message: "공유 프로젝트를 찾을 수 없습니다.",
      },
      {
        status: 404,
      },
    );
  }

  return NextResponse.json(
    {
      groups,
      resultCount: groups.reduce((total, group) => total + group.matches.length, 0),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { searchProjectForUser } from "@/server/projects/queries";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}`);
  const query = request.url ? new URL(request.url).searchParams.get("query") ?? "" : "";
  const groups = await searchProjectForUser(projectId, user.id, query);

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

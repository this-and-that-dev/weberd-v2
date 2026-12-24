import { NextResponse } from "next/server";
import { getSharedProjectTableDetail } from "@/server/projects/queries";

type RouteContext = {
  params: Promise<{
    shareToken: string;
    tableId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { shareToken, tableId } = await context.params;
  const table = await getSharedProjectTableDetail(shareToken, tableId);

  if (!table) {
    return NextResponse.json({ message: "공유 링크에 접근할 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json(
    { table },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

import { NextResponse } from "next/server";
import { getAuthorizedQaViewerSession } from "@/server/qa-results/auth";
import { listQaRuns } from "@/server/qa-results/queries";

export async function GET(request: Request) {
  const auth = await getAuthorizedQaViewerSession();
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const items = await listQaRuns({
    decision: searchParams.get("decision") ?? undefined,
    query: searchParams.get("q") ?? undefined,
    source: searchParams.get("source") ?? undefined,
  });

  return NextResponse.json({
    items: items.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
    })),
  });
}

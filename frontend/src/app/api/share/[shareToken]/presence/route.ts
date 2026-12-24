import { NextRequest, NextResponse } from "next/server";
import {
  deleteSharedProjectPresence,
  getSharedProjectPresence,
  updateSharedProjectPresence,
  type ProjectPresencePayload,
} from "@/server/projects/presence";

type RouteContext = {
  params: Promise<{
    shareToken: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { shareToken } = await context.params;
  const folderId = request.nextUrl.searchParams.get("folderId");
  const snapshot = await getSharedProjectPresence(shareToken, folderId);

  if (!snapshot) {
    return NextResponse.json({ message: "공유 링크에 접근할 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { shareToken } = await context.params;

  if (request.nextUrl.searchParams.get("leave") === "1") {
    const leaveResult = await deleteSharedProjectPresence(shareToken);

    if (!leaveResult) {
      return NextResponse.json({ message: "공유 링크에 접근할 수 없습니다." }, { status: 404 });
    }

    return NextResponse.json({ ok: true }, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }

  const payload = await request.json().catch(() => ({})) as ProjectPresencePayload;
  const result = await updateSharedProjectPresence(shareToken, payload);

  if (!result) {
    return NextResponse.json({ message: "공유 링크에 접근할 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json({ ok: true }, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { shareToken } = await context.params;
  const result = await deleteSharedProjectPresence(shareToken);

  if (!result) {
    return NextResponse.json({ message: "공유 링크에 접근할 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json({ ok: true }, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

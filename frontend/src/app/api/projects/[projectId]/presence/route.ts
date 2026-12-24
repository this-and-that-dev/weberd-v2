import { NextRequest, NextResponse } from "next/server";
import {
  deleteMemberProjectPresence,
  getMemberProjectPresence,
  releaseMemberFolderEditLock,
  updateMemberProjectPresence,
  type ProjectPresencePayload,
} from "@/server/projects/presence";
import { getApiProjectUserId } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const userId = await getApiProjectUserId(request, projectId);

  if (!userId) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const folderId = request.nextUrl.searchParams.get("folderId");
  const snapshot = await getMemberProjectPresence(projectId, userId, folderId, { skipProjectRoleCheck: true });

  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const userId = await getApiProjectUserId(request, projectId);

  if (!userId) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  if (request.nextUrl.searchParams.get("leave") === "1") {
    await deleteMemberProjectPresence(projectId, userId, { skipProjectRoleCheck: true });

    return NextResponse.json({ ok: true }, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }

  const payload = await request.json().catch(() => ({})) as ProjectPresencePayload;

  const presence = await updateMemberProjectPresence(projectId, userId, payload, { skipProjectRoleCheck: true });
  const hasActiveEditLock = Boolean(
    presence.editLockToken &&
    presence.editLockExpiresAt &&
    presence.editLockExpiresAt.getTime() >= Date.now(),
  );

  return NextResponse.json({
    editLockExpiresAt: hasActiveEditLock ? presence.editLockExpiresAt?.toISOString() ?? null : null,
    editLockToken: hasActiveEditLock ? presence.editLockToken ?? null : null,
    ok: true,
  }, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const userId = await getApiProjectUserId(request, projectId);

  if (!userId) {
    return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
  }

  const folderId = request.nextUrl.searchParams.get("folderId");

  if (!folderId) {
    await deleteMemberProjectPresence(projectId, userId, { skipProjectRoleCheck: true });

    return NextResponse.json({ ok: true }, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }

  await releaseMemberFolderEditLock(projectId, userId, folderId, { skipProjectRoleCheck: true });

  return NextResponse.json({ ok: true }, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

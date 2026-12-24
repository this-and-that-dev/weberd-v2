import { ProjectRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/server/auth/session";
import { canManageProject } from "@/server/projects/permissions";
import { getProjectShareMembersForUser } from "@/server/projects/queries";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

function buildShareMembersResponse({
  availableMembers,
  members,
  shareSettings,
}: Awaited<ReturnType<typeof getProjectShareMembersForUser>>) {
  return {
    currentMembers: members.map((member) => ({
      id: member.id,
      image: member.user.image,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
    })),
    selectableMembers: availableMembers.map((member) => ({
      id: member.id,
      image: member.image,
      name: member.name ?? "이름 없음",
      email: member.email ?? "",
    })),
    shareSettings,
  };
}

export async function GET(_request: Request, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}`);
  const share = await getProjectShareMembersForUser(projectId, user.id);

  if (!canManageProject(share.role)) {
    return NextResponse.json({ message: "소유자만 공유 멤버를 조회할 수 있습니다." }, { status: 403 });
  }

  return NextResponse.json(buildShareMembersResponse(share));
}

export async function POST(request: Request, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}`);
  const share = await getProjectShareMembersForUser(projectId, user.id);

  if (!canManageProject(share.role)) {
    return NextResponse.json({ message: "소유자만 공유 멤버를 추가할 수 있습니다." }, { status: 403 });
  }

  const payload: unknown = await request.json().catch(() => null);
  const rawUserIds =
    payload && typeof payload === "object" && "userIds" in payload && Array.isArray(payload.userIds)
      ? payload.userIds
      : [];
  const userIds: string[] = Array.from(
    new Set<string>(
      rawUserIds.flatMap((userId: unknown): string[] => {
        if (typeof userId !== "string") {
          return [];
        }

        const trimmedUserId = userId.trim();

        return trimmedUserId ? [trimmedUserId] : [];
      }),
    ),
  );

  if (userIds.length === 0) {
    return NextResponse.json({ message: "추가할 멤버를 선택하세요." }, { status: 400 });
  }

  const targetUsers = await prisma.user.findMany({
    where: {
      id: {
        in: userIds,
      },
    },
    select: {
      id: true,
    },
  });

  if (targetUsers.length !== userIds.length) {
    return NextResponse.json({ message: "가입된 사용자를 모두 찾을 수 없습니다." }, { status: 400 });
  }

  await prisma.projectMember.createMany({
    data: targetUsers.map((targetUser) => ({
      projectId,
      userId: targetUser.id,
      role: ProjectRole.EDITOR,
    })),
    skipDuplicates: true,
  });

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/edit`);

  const updatedShare = await getProjectShareMembersForUser(projectId, user.id);

  return NextResponse.json(buildShareMembersResponse(updatedShare));
}

export async function DELETE(request: Request, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}`);
  const share = await getProjectShareMembersForUser(projectId, user.id);

  if (!canManageProject(share.role)) {
    return NextResponse.json({ message: "소유자만 공유 멤버를 제거할 수 있습니다." }, { status: 403 });
  }

  const payload: unknown = await request.json().catch(() => null);
  const memberId =
    payload && typeof payload === "object" && "memberId" in payload && typeof payload.memberId === "string"
      ? payload.memberId.trim()
      : "";

  if (!memberId) {
    return NextResponse.json({ message: "제거할 멤버를 확인하세요." }, { status: 400 });
  }

  const member = await prisma.projectMember.findUnique({
    where: {
      id: memberId,
    },
    select: {
      id: true,
      projectId: true,
      role: true,
    },
  });

  if (!member || member.projectId !== projectId) {
    return NextResponse.json({ message: "멤버를 찾을 수 없습니다." }, { status: 404 });
  }

  if (member.role === ProjectRole.OWNER) {
    return NextResponse.json({ message: "소유자는 멤버 목록에서 제거할 수 없습니다." }, { status: 400 });
  }

  await prisma.projectMember.delete({
    where: {
      id: member.id,
    },
  });

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/edit`);

  const updatedShare = await getProjectShareMembersForUser(projectId, user.id);

  return NextResponse.json(buildShareMembersResponse(updatedShare));
}

export async function PATCH(request: Request, context: RouteContext) {
  const { projectId } = await context.params;
  const user = await requireUser(`/projects/${projectId}`);
  const { role } = await getProjectShareMembersForUser(projectId, user.id);

  if (!canManageProject(role)) {
    return NextResponse.json({ message: "소유자만 공유 링크 설정을 변경할 수 있습니다." }, { status: 403 });
  }

  const payload = await request.json().catch(() => null);

  if (typeof payload?.isShareEnabled !== "boolean") {
    return NextResponse.json({ message: "공유 설정을 확인하세요." }, { status: 400 });
  }

  const project = await prisma.project.update({
    where: {
      id: projectId,
    },
    data: {
      isShareEnabled: payload.isShareEnabled,
    },
    select: {
      isShareEnabled: true,
      shareToken: true,
    },
  });

  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/edit`);

  return NextResponse.json({
    shareSettings: project,
  });
}

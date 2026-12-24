import { NextRequest, NextResponse } from "next/server";
import {
  exchangeContentType,
  exchangeFileExtension,
  normalizeExchangeFormat,
  serializeErdExchangeDocument,
} from "@/lib/erd-file-exchange";
import { requireUser } from "@/server/auth/session";
import {
  buildProjectExchangeDocument,
  loadProjectForExport,
  safeExportFileName,
} from "@/server/projects/erd-export";
import { requireProjectEditor } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const format = normalizeExchangeFormat(request.nextUrl.searchParams.get("format"));

  if (!format) {
    return NextResponse.json({ message: "지원 형식은 ERwin XML, CWM XMI, JSON입니다." }, { status: 400 });
  }

  const user = await requireUser(`/projects/${projectId}/edit`);
  await requireProjectEditor(projectId, user.id);

  const project = await loadProjectForExport(projectId);
  if (!project) {
    return NextResponse.json({ message: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  }

  const document = buildProjectExchangeDocument(project);
  if (document.tables.length === 0) {
    return NextResponse.json({ message: "내보낼 ERD가 없습니다." }, { status: 404 });
  }

  const body = serializeErdExchangeDocument(document, format);
  const fileName = `${safeExportFileName(project.name, "project")}-project.${exchangeFileExtension(format)}`;

  return new NextResponse(body, {
    headers: {
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Content-Type": exchangeContentType(format),
    },
  });
}

import { NextRequest, NextResponse } from "next/server";
import {
  exchangeContentType,
  exchangeFileExtension,
  normalizeExchangeFormat,
  serializeErdExchangeDocument,
} from "@/lib/erd-file-exchange";
import { requireUser } from "@/server/auth/session";
import {
  buildFolderExchangeDocument,
  loadFolderForExport,
  safeExportFileName,
} from "@/server/projects/erd-export";
import { requireProjectEditor } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    projectId: string;
    folderId: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { projectId, folderId } = await context.params;
  const format = normalizeExchangeFormat(request.nextUrl.searchParams.get("format"));

  if (!format) {
    return NextResponse.json({ message: "지원 형식은 ERwin XML, CWM XMI, JSON입니다." }, { status: 400 });
  }

  const user = await requireUser(`/projects/${projectId}?folderId=${folderId}`);
  await requireProjectEditor(projectId, user.id);

  const folder = await loadFolderForExport(projectId, folderId);
  const diagram = folder?.diagrams[0];
  if (!folder || !diagram) {
    return NextResponse.json({ message: "내보낼 ERD가 없습니다." }, { status: 404 });
  }

  const document = buildFolderExchangeDocument(folder, diagram);
  const body = serializeErdExchangeDocument(document, format);
  const fileName = `${safeExportFileName(folder.name, "erd")}-${safeExportFileName(diagram.name, "erd")}.${exchangeFileExtension(format)}`;

  return new NextResponse(body, {
    headers: {
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Content-Type": exchangeContentType(format),
    },
  });
}

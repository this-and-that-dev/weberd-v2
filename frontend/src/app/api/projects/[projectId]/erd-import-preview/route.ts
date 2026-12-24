import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  buildErdImportPreview,
  detectErdExchangeFormat,
  MAX_ERD_IMPORT_FILE_SIZE_BYTES,
  MAX_ERD_IMPORT_FILE_SIZE_LABEL,
  normalizeImportDocumentsForProjectDbms,
  parseErdExchangeDocuments,
  type ErdExchangeFormat,
  normalizeExchangeFormat,
} from "@/lib/erd-file-exchange";
import { requireUser } from "@/server/auth/session";
import { requireProjectEditor } from "@/server/projects/permissions";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const formData = await request.formData();
  const sourceType = formData.get("sourceType")?.toString() === "ddl" ? "ddl" : "file";
  const file = formData.get("file");
  const ddlText = formData.get("ddlText")?.toString() ?? "";
  const requestedFormat = formData.get("format")?.toString();

  if (sourceType === "file" && (!(file instanceof File) || file.size === 0)) {
    return NextResponse.json({ message: "미리보기할 ERD 파일을 선택하세요." }, { status: 400 });
  }

  if (sourceType === "ddl" && ddlText.trim().length === 0) {
    return NextResponse.json({ message: "미리보기할 DDL 문을 입력하세요." }, { status: 400 });
  }

  if (sourceType === "file" && file instanceof File && file.size > MAX_ERD_IMPORT_FILE_SIZE_BYTES) {
    return NextResponse.json({ message: `가져오기 파일은 최대 ${MAX_ERD_IMPORT_FILE_SIZE_LABEL}까지 지원합니다.` }, { status: 400 });
  }

  const user = await requireUser(`/projects/${projectId}/edit`);
  await requireProjectEditor(projectId, user.id);

  const project = await prisma.project.findUnique({
    where: {
      id: projectId,
    },
    select: {
      dbmsType: true,
    },
  });

  if (!project) {
    return NextResponse.json({ message: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  }

  const fileName = sourceType === "ddl" ? "DDL 직접 입력" : file instanceof File ? file.name : "";
  const content = sourceType === "ddl" ? ddlText : file instanceof File ? await file.text() : "";
  const detectedFormat = sourceType === "ddl" ? "ddl" : detectErdExchangeFormat(content, fileName);
  const requestedNormalizedFormat = requestedFormat ? normalizeExchangeFormat(requestedFormat, fileName) : null;

  const candidateFormats = Array.from(new Set(
    [
      detectedFormat,
      requestedNormalizedFormat,
    ].filter(Boolean),
  )) as ErdExchangeFormat[];

  if (candidateFormats.length === 0) {
    return NextResponse.json({ message: "지원 형식은 ERwin XML, CWM XMI, JSON, SQL DDL입니다." }, { status: 400 });
  }

  try {
    let parseError: Error | null = null;
    let format: ErdExchangeFormat = candidateFormats[0];
    let documents: ReturnType<typeof parseErdExchangeDocuments> | null = null;

    for (const candidate of candidateFormats) {
      try {
        documents = parseErdExchangeDocuments(content, candidate, {
          dbms: project.dbmsType,
          sourceName: fileName,
        });
        format = candidate;
        parseError = null;
        break;
      } catch (error) {
        parseError = error instanceof Error ? error : new Error("ERD 파일을 파싱할 수 없습니다.");
      }
    }

    if (!documents) {
      throw parseError ?? new Error("ERD 파일을 파싱할 수 없습니다.");
    }

    const normalizedDocuments = normalizeImportDocumentsForProjectDbms(documents, project.dbmsType);

    return NextResponse.json(buildErdImportPreview(normalizedDocuments, {
      fileName,
      format,
      projectDbms: project.dbmsType,
    }));
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "ERD 파일을 파싱할 수 없습니다." },
      { status: 400 },
    );
  }
}

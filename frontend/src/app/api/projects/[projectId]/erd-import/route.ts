import { NextRequest, NextResponse } from "next/server";
import { importErdFile } from "@/server/actions/platform";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  const { projectId } = await context.params;
  const formData = await request.formData();
  const formProjectId = formData.get("projectId")?.toString();

  if (formProjectId && formProjectId !== projectId) {
    return NextResponse.json({ message: "프로젝트 정보가 일치하지 않습니다." }, { status: 400 });
  }

  formData.set("projectId", projectId);

  try {
    return NextResponse.json(await importErdFile(formData));
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "ERD 파일을 가져올 수 없습니다." },
      { status: 400 },
    );
  }
}

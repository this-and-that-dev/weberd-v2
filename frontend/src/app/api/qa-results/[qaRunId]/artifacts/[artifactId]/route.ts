import { NextResponse } from "next/server";
import { maskQaSensitiveText } from "@/features/qa-results/qa-results-policy.mjs";
import { getAuthorizedQaViewerSession } from "@/server/qa-results/auth";
import { getQaArtifactRecord } from "@/server/qa-results/queries";
import { isQaArtifactFileNotFound, readQaArtifactFile } from "@/server/qa-results/storage";

type QaArtifactRouteContext = {
  params: Promise<{
    artifactId: string;
    qaRunId: string;
  }>;
};

/**
 * QA 증거 자료는 공개 정적 경로가 아닌 권한 검사 기반 API를 통해서만 제공한다.
 * 보관 기간 만료 등으로 삭제된 증거 자료는 권한자에게도 파일 미리보기/다운로드를 제공하지 않는다.
 */
export async function GET(_request: Request, context: QaArtifactRouteContext) {
  const auth = await getAuthorizedQaViewerSession();
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status });
  }

  const { artifactId, qaRunId } = await context.params;
  const artifact = await getQaArtifactRecord(qaRunId, artifactId);

  if (!artifact) {
    return NextResponse.json({ message: "증거 자료를 찾을 수 없습니다." }, { status: 404 });
  }

  if (artifact.deletedAt) {
    return NextResponse.json(
      {
        deleteReason: artifact.deleteReason,
        deletedAt: artifact.deletedAt.toISOString(),
        message: "보관 기간 만료로 삭제된 증거 자료입니다.",
      },
      { status: 410 },
    );
  }

  let bytes: Buffer;
  try {
    bytes = await readQaArtifactFile(artifact.filePath);
  } catch (error) {
    if (isQaArtifactFileNotFound(error)) {
      return NextResponse.json({ message: "증거 자료 파일이 존재하지 않습니다." }, { status: 404 });
    }
    return NextResponse.json({ message: "증거 자료를 읽는 중 오류가 발생했습니다." }, { status: 500 });
  }

  // 텍스트 기반 콘솔/네트워크 로그는 응답 직전에도 민감정보 마스킹을 이중 적용한다.
  if (artifact.type === "CONSOLE_LOG" || artifact.type === "NETWORK_LOG") {
    const maskedText = maskQaSensitiveText(bytes.toString("utf8")) ?? "";
    return new NextResponse(maskedText, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="${encodeURIComponent(artifact.title)}"`,
        "Content-Type": `${artifact.mimeType}; charset=utf-8`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const dispositionType = artifact.type === "SCREENSHOT" ? "inline" : "attachment";

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `${dispositionType}; filename="${encodeURIComponent(artifact.title)}"`,
      "Content-Type": artifact.mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

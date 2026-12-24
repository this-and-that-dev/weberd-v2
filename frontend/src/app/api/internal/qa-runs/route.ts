import { NextResponse } from "next/server";
import { authenticateInternalQaIngestRequest } from "@/server/qa-results/auth";
import { createQaRunFromInternalApi } from "@/server/qa-results/ingest";

/**
 * Codex / QA CLI가 취합한 QA 실행 결과를 DB에 적재하는 내부 전용 API.
 * 일반 사용자 세션으로는 접근할 수 없고, 내부 저장 전용 토큰 인증을 통과해야 한다.
 */
export async function POST(request: Request) {
  const auth = authenticateInternalQaIngestRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "유효한 JSON 요청 본문이 필요합니다." }, { status: 400 });
  }

  try {
    const result = await createQaRunFromInternalApi(body, {
      channelSource: auth.channelSource,
    });

    if (!result.ok) {
      return NextResponse.json({ message: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        id: result.qaRun.id,
        qaRun: result.qaRun,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ message: "QA 실행 결과를 저장하는 중 오류가 발생했습니다." }, { status: 500 });
  }
}

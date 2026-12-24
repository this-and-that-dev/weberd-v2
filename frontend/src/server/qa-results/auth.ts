import { timingSafeEqual } from "node:crypto";
import type { QaRunSource } from "@prisma/client";
import { getCurrentSession } from "@/server/auth/session";
import { getFeedbackReviewPermissionForUser } from "@/server/feedback/reviews";

export type InternalQaAuthResult =
  | {
      channelSource: QaRunSource | null;
      ok: true;
    }
  | {
      message: string;
      ok: false;
      status: 401 | 403;
    };

/**
 * 내부 QA 결과 저장 API의 호출 주체를 검증한다.
 * 일반 사용자 세션 쿠키만 있는 요청은 거부하고, 내부 저장 전용 토큰이 일치하는 호출만 허용한다.
 */
export function authenticateInternalQaIngestRequest(request: Request): InternalQaAuthResult {
  const token = extractInternalToken(request);

  if (!token) {
    return {
      message: "내부 QA 저장 인증 토큰이 필요합니다. 일반 사용자 세션으로는 호출할 수 없습니다.",
      ok: false,
      status: 401,
    };
  }

  // 채널별 전용 토큰이 매칭되면 서버가 source를 고정해 payload 위조를 방지한다.
  const channelTokenMap: Array<{ envValue: string | undefined; source: QaRunSource }> = [
    { envValue: process.env.QA_INTERNAL_CODEX_TOKEN, source: "CODEX_COMMAND" },
    { envValue: process.env.QA_INTERNAL_CLI_TOKEN, source: "QA_CLI" },
    { envValue: process.env.QA_INTERNAL_IMPORT_TOKEN, source: "MANUAL_IMPORT" },
  ];

  for (const entry of channelTokenMap) {
    if (entry.envValue && safeCompareToken(token, entry.envValue)) {
      return {
        channelSource: entry.source,
        ok: true,
      };
    }
  }

  const sharedToken = process.env.QA_INTERNAL_API_TOKEN;
  if (sharedToken && safeCompareToken(token, sharedToken)) {
    const channelHeader = request.headers.get("x-qa-source-channel")?.trim().toUpperCase();
    const channelSource =
      channelHeader === "CODEX_COMMAND" || channelHeader === "QA_CLI" || channelHeader === "MANUAL_IMPORT"
        ? channelHeader
        : null;

    return {
      channelSource,
      ok: true,
    };
  }

  return {
    message: "유효하지 않은 내부 QA 저장 인증 토큰입니다.",
    ok: false,
    status: 403,
  };
}

/**
 * QA 결과 조회 권한 여부를 확인한다.
 * MVP에서는 별도 QA 권한 테이블을 만들지 않고 FeedbackReviewerPermission.canViewReview를 재사용한다.
 */
export async function canUserViewQaResults(userId?: string | null) {
  if (!userId) {
    return false;
  }

  const permission = await getFeedbackReviewPermissionForUser(userId);
  return permission.canViewReview;
}

/**
 * API 라우트에서 현재 로그인 사용자가 QA 결과 조회 권한을 가지는지 검사한다.
 */
export async function getAuthorizedQaViewerSession() {
  const session = await getCurrentSession();

  if (!session?.user?.id) {
    return {
      message: "로그인이 필요합니다.",
      ok: false as const,
      status: 401 as const,
    };
  }

  const allowed = await canUserViewQaResults(session.user.id);
  if (!allowed) {
    return {
      message: "QA 결과 조회 권한이 없습니다.",
      ok: false as const,
      status: 403 as const,
    };
  }

  return {
    ok: true as const,
    user: session.user,
  };
}

function extractInternalToken(request: Request) {
  const headerToken = request.headers.get("x-qa-internal-token")?.trim();
  if (headerToken) {
    return headerToken;
  }

  const authorization = request.headers.get("authorization")?.trim();
  if (authorization && /^Bearer\s+/i.test(authorization)) {
    return authorization.replace(/^Bearer\s+/i, "").trim();
  }

  return "";
}

function safeCompareToken(actual: string, expected: string) {
  const actualBuffer = Buffer.from(actual, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
}

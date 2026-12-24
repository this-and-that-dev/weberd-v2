/**
 * QA 결과 조회 및 내부 저장 API에서 공통으로 사용하는 도메인 검증·마스킹·정렬 규칙.
 * 서버와 클라이언트, 단위 테스트가 동일한 규칙을 공유하도록 순수 모듈로 분리한다.
 */

export const QA_RUN_SOURCES = ["CODEX_COMMAND", "QA_CLI", "MANUAL_IMPORT"];
export const QA_RUN_STATUSES = ["RUNNING", "COMPLETED", "ERROR"];
export const QA_FINAL_DECISIONS = ["PASS", "CONDITIONAL_PASS", "FAIL", "NEEDS_SCOPE_DOCUMENT"];
export const QA_ISSUE_SEVERITIES = ["HIGH", "MEDIUM", "LOW"];
export const QA_ARTIFACT_TYPES = ["SCREENSHOT", "TRACE", "CONSOLE_LOG", "NETWORK_LOG"];
export const QA_ARTIFACT_CAPTURE_SCOPES = ["PARTIAL", "FULL", "LOG_ONLY"];

export const QA_ARTIFACT_RETENTION_DAYS = 30;
export const QA_ARTIFACT_EXPIRED_DELETE_REASON = "보관 기간 만료(30일)";

/**
 * 증거 자료 유형별 허용 MIME 유형과 최대 크기 제한.
 * 대용량 또는 허용되지 않은 실행 파일 저장을 사전에 차단한다.
 */
export const QA_ARTIFACT_LIMITS = {
  SCREENSHOT: {
    maxBytes: 10 * 1024 * 1024,
    mimeTypes: ["image/png", "image/jpeg", "image/webp"],
  },
  TRACE: {
    maxBytes: 25 * 1024 * 1024,
    mimeTypes: ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
  },
  CONSOLE_LOG: {
    maxBytes: 5 * 1024 * 1024,
    mimeTypes: ["text/plain", "application/json", "text/log"],
  },
  NETWORK_LOG: {
    maxBytes: 5 * 1024 * 1024,
    mimeTypes: ["text/plain", "application/json", "text/log"],
  },
};

const SEVERITY_RANK = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

/**
 * 로그, 요약, 오류 설명에 토큰·쿠키·비밀번호·개인정보가 남지 않도록 마스킹한다.
 */
export function maskQaSensitiveText(value) {
  if (typeof value !== "string" || value.length === 0) {
    return value ?? null;
  }

  return value
    // Authorization Bearer 토큰과 JWT 패턴을 우선 마스킹한다.
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "$1[MASKED]")
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[MASKED_JWT]")
    // Cookie / Set-Cookie 헤더 값 전체를 마스킹한다.
    .replace(/((?:set-)?cookie\s*[:=]\s*)([^\r\n;]+)/gi, "$1[MASKED]")
    // 비밀번호, 토큰, 시크릿 키-값 쌍을 마스킹한다.
    .replace(
      /((?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?token|refresh[_-]?token)\s*["']?\s*[:=]\s*["']?)([^"'\s,&;}\]]+)/gi,
      "$1[MASKED]",
    )
    // 이메일 주소와 국내 휴대폰번호 형식을 마스킹한다.
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[MASKED_EMAIL]")
    .replace(/\b01[016789]-?\d{3,4}-?\d{4}\b/g, "[MASKED_PHONE]");
}

/**
 * 중첩된 JSON 메타데이터 안의 문자열에도 민감정보 마스킹을 재귀 적용한다.
 */
export function maskQaMetadata(value) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    return maskQaSensitiveText(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => maskQaMetadata(item));
  }

  if (typeof value === "object") {
    const masked = {};
    for (const [key, entry] of Object.entries(value)) {
      // 키 이름 자체가 민감정보인 경우 값을 통째로 마스킹한다.
      if (/(password|token|secret|cookie|authorization|apikey|api_key)/i.test(key)) {
        masked[key] = "[MASKED]";
      } else {
        masked[key] = maskQaMetadata(entry);
      }
    }
    return masked;
  }

  return value;
}

/**
 * 증거 자료 저장 경로가 공개 URL이나 상위 디렉토리 탈출 경로가 아닌 비공개 상대 키인지 검증한다.
 */
export function isSafePrivateArtifactPath(filePath) {
  if (typeof filePath !== "string") {
    return false;
  }

  const trimmed = filePath.trim();
  if (!trimmed || trimmed.length > 500) {
    return false;
  }

  // 공개 URL, 절대 경로, public 정적 경로, 경로 탈출 문자는 모두 거부한다.
  if (
    /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("\\") ||
    trimmed.includes("\0") ||
    trimmed.includes("\\") ||
    /(^|\/)\.\.(\/|$)/.test(trimmed) ||
    /(^|\/)public(\/|$)/i.test(trimmed)
  ) {
    return false;
  }

  return true;
}

/**
 * QA 실행 생성 시각 기준으로 증거 자료 보관 만료 시각(기본 30일)을 계산한다.
 */
export function calculateQaArtifactExpiresAt(baseDate = new Date(), retentionDays = QA_ARTIFACT_RETENTION_DAYS) {
  const start = baseDate instanceof Date ? baseDate : new Date(baseDate);
  return new Date(start.getTime() + retentionDays * 24 * 60 * 60 * 1000);
}

/**
 * 호출 채널(내부 인증 주체)과 payload.source를 대조해 신뢰 가능한 source를 확정한다.
 * payload.source만 신뢰하지 않고, 인증 주체가 고정된 경우 불일치 요청을 거부한다.
 */
export function resolveQaRunSource({ channelSource, requestedSource }) {
  if (channelSource && !QA_RUN_SOURCES.includes(channelSource)) {
    return { ok: false, error: "지원하지 않는 내부 저장 채널입니다." };
  }

  if (requestedSource !== undefined && requestedSource !== null && !QA_RUN_SOURCES.includes(requestedSource)) {
    return { ok: false, error: "허용되지 않은 QA 실행 생성 주체(source)입니다." };
  }

  if (channelSource) {
    if (requestedSource && requestedSource !== channelSource) {
      return {
        ok: false,
        error: `호출 채널(${channelSource})과 요청한 source(${requestedSource})가 일치하지 않습니다.`,
      };
    }

    return { ok: true, source: channelSource };
  }

  if (!requestedSource) {
    return { ok: false, error: "QA 실행 생성 주체(source)가 필요합니다." };
  }

  return { ok: true, source: requestedSource };
}

/**
 * 단일 증거 자료 입력값을 검증하고 마스킹·만료일을 보강한 정규화 객체를 반환한다.
 */
export function validateQaArtifactInput(artifact, baseDate = new Date()) {
  if (!artifact || typeof artifact !== "object") {
    return { ok: false, error: "증거 자료 형식이 올바르지 않습니다." };
  }

  if (!QA_ARTIFACT_TYPES.includes(artifact.type)) {
    return { ok: false, error: "허용되지 않은 증거 자료 유형입니다." };
  }

  const title = normalizeOptionalString(artifact.title);
  if (!title) {
    return { ok: false, error: "증거 자료 제목이 필요합니다." };
  }

  if (!isSafePrivateArtifactPath(artifact.filePath)) {
    return {
      ok: false,
      error: "증거 자료 경로는 공개 URL이나 절대 경로가 아닌 비공개 내부 경로여야 합니다.",
    };
  }

  const limit = QA_ARTIFACT_LIMITS[artifact.type];
  const fileSizeBytes = Number(artifact.fileSizeBytes);
  if (!Number.isInteger(fileSizeBytes) || fileSizeBytes <= 0 || fileSizeBytes > limit.maxBytes) {
    return {
      ok: false,
      error: `증거 자료 파일 크기가 허용 범위(1B~${Math.round(limit.maxBytes / (1024 * 1024))}MB)를 벗어났습니다.`,
    };
  }

  const mimeType = normalizeOptionalString(artifact.mimeType)?.toLowerCase() ?? "";
  if (!limit.mimeTypes.includes(mimeType)) {
    return {
      ok: false,
      error: `증거 자료 유형(${artifact.type})에서 허용하지 않는 MIME 유형(${mimeType || "없음"})입니다.`,
    };
  }

  const defaultCaptureScope = artifact.type === "SCREENSHOT" ? "PARTIAL" : "LOG_ONLY";
  const captureScope = artifact.captureScope ?? defaultCaptureScope;
  if (!QA_ARTIFACT_CAPTURE_SCOPES.includes(captureScope)) {
    return { ok: false, error: "허용되지 않은 캡처 범위(captureScope)입니다." };
  }

  const maskedMetadata = maskQaMetadata(artifact.metadata ?? null);

  if (artifact.type === "SCREENSHOT" && captureScope === "FULL") {
    const fullCaptureReason =
      maskedMetadata && typeof maskedMetadata === "object" && typeof maskedMetadata.fullCaptureReason === "string"
        ? maskedMetadata.fullCaptureReason.trim()
        : "";
    if (!fullCaptureReason) {
      return {
        ok: false,
        error: "전체 화면 스크린샷(FULL)은 metadata.fullCaptureReason에 전체 캡처 사유를 남겨야 합니다.",
      };
    }
  }

  let expiresAt = calculateQaArtifactExpiresAt(baseDate);
  if (artifact.expiresAt) {
    const parsedExpiresAt = new Date(artifact.expiresAt);
    if (Number.isNaN(parsedExpiresAt.getTime())) {
      return { ok: false, error: "증거 자료 만료 시각(expiresAt) 형식이 올바르지 않습니다." };
    }
    const maxExpiresAt = calculateQaArtifactExpiresAt(baseDate, QA_ARTIFACT_RETENTION_DAYS);
    expiresAt = parsedExpiresAt > maxExpiresAt ? maxExpiresAt : parsedExpiresAt;
  }

  return {
    ok: true,
    value: {
      captureScope,
      expiresAt,
      filePath: artifact.filePath.trim(),
      fileSizeBytes,
      metadata: maskedMetadata,
      mimeType,
      title: maskQaSensitiveText(title),
      type: artifact.type,
    },
  };
}

/**
 * 내부 저장 API 요청 payload 전체를 검증하고 DB 저장 가능한 정규화 모델로 변환한다.
 */
export function validateQaRunPayload(payload, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  if (!payload || typeof payload !== "object") {
    return { ok: false, error: "요청 본문이 비어 있거나 올바르지 않습니다." };
  }

  const target = normalizeOptionalString(payload.target);
  if (!target) {
    return { ok: false, error: "테스트 대상(target)은 필수 입력값입니다." };
  }

  const sourceResult = resolveQaRunSource({
    channelSource: options.channelSource ?? null,
    requestedSource: payload.source,
  });
  if (!sourceResult.ok) {
    return sourceResult;
  }

  const status = payload.status ?? "COMPLETED";
  if (!QA_RUN_STATUSES.includes(status)) {
    return { ok: false, error: "허용되지 않은 QA 실행 상태(status)입니다." };
  }

  const totalCount = parseNonNegativeInteger(payload.totalCount);
  const passedCount = parseNonNegativeInteger(payload.passedCount);
  const failedCount = parseNonNegativeInteger(payload.failedCount);
  const skippedCount = parseNonNegativeInteger(payload.skippedCount);

  if (totalCount === null || passedCount === null || failedCount === null || skippedCount === null) {
    return {
      ok: false,
      error: "전체/성공/실패/미실행 테스트 수는 0 이상의 정수로 입력해야 합니다.",
    };
  }

  if (totalCount !== passedCount + failedCount + skippedCount) {
    return {
      ok: false,
      error: `테스트 수 정합성이 맞지 않습니다. (전체 ${totalCount} != 성공 ${passedCount} + 실패 ${failedCount} + 미실행 ${skippedCount})`,
    };
  }

  const rawIssues = Array.isArray(payload.issues) ? payload.issues : [];
  if (payload.issues !== undefined && !Array.isArray(payload.issues)) {
    return { ok: false, error: "오류 목록(issues)은 배열이어야 합니다." };
  }

  if (payload.issueCount !== undefined && payload.issueCount !== null) {
    const requestedIssueCount = parseNonNegativeInteger(payload.issueCount);
    if (requestedIssueCount === null || requestedIssueCount !== rawIssues.length) {
      return {
        ok: false,
        error: `오류 건수(issueCount=${payload.issueCount})가 실제 오류 목록 개수(${rawIssues.length})와 일치하지 않습니다.`,
      };
    }
  }

  const scopeDocumentPath = normalizeOptionalString(payload.scopeDocumentPath);
  const scopeDocumentCommitHash = normalizeOptionalString(payload.scopeDocumentCommitHash);
  const scopeDocumentContentHash = normalizeOptionalString(payload.scopeDocumentContentHash);

  let finalDecision = payload.finalDecision;
  let normalizedStatus = status;

  if (!scopeDocumentPath) {
    // 기준 문서가 없으면 임의로 통과/실패를 확정하지 않고 NEEDS_SCOPE_DOCUMENT로 기록한다.
    if (finalDecision && finalDecision !== "NEEDS_SCOPE_DOCUMENT") {
      return {
        ok: false,
        error: "기준 문서가 없는 QA 실행의 최종 판단은 NEEDS_SCOPE_DOCUMENT여야 합니다.",
      };
    }
    finalDecision = "NEEDS_SCOPE_DOCUMENT";
    if (normalizedStatus !== "ERROR") {
      normalizedStatus = "COMPLETED";
    }
  } else if (!QA_FINAL_DECISIONS.includes(finalDecision)) {
    return { ok: false, error: "허용되지 않은 최종 판단(finalDecision)입니다." };
  }

  const normalizedIssues = [];
  for (let index = 0; index < rawIssues.length; index += 1) {
    const issue = rawIssues[index];
    if (!issue || typeof issue !== "object") {
      return { ok: false, error: `${index + 1}번째 오류 항목 형식이 올바르지 않습니다.` };
    }

    if (!QA_ISSUE_SEVERITIES.includes(issue.severity)) {
      return { ok: false, error: `${index + 1}번째 오류의 심각도(severity)가 올바르지 않습니다.` };
    }

    const title = normalizeOptionalString(issue.title);
    if (!title) {
      return { ok: false, error: `${index + 1}번째 오류의 제목(title)이 필요합니다.` };
    }

    const issueArtifacts = [];
    if (issue.artifacts !== undefined) {
      if (!Array.isArray(issue.artifacts)) {
        return { ok: false, error: `${index + 1}번째 오류의 증거 자료 목록이 배열이 아닙니다.` };
      }

      for (const artifact of issue.artifacts) {
        const artifactResult = validateQaArtifactInput(artifact, now);
        if (!artifactResult.ok) {
          return artifactResult;
        }
        issueArtifacts.push(artifactResult.value);
      }
    }

    normalizedIssues.push({
      actualResult: maskQaSensitiveText(normalizeOptionalString(issue.actualResult)),
      artifacts: issueArtifacts,
      consoleErrorSummary: maskQaSensitiveText(normalizeOptionalString(issue.consoleErrorSummary)),
      expectedResult: maskQaSensitiveText(normalizeOptionalString(issue.expectedResult)),
      isE2eTestCandidate: Boolean(issue.isE2eTestCandidate),
      isIntegrationTestCandidate: Boolean(issue.isIntegrationTestCandidate),
      needsUnitTest: Boolean(issue.needsUnitTest),
      networkErrorSummary: maskQaSensitiveText(normalizeOptionalString(issue.networkErrorSummary)),
      reproductionSteps: maskQaSensitiveText(normalizeOptionalString(issue.reproductionSteps)),
      severity: issue.severity,
      targetArea: maskQaSensitiveText(normalizeOptionalString(issue.targetArea)),
      testIdentifier: normalizeOptionalString(issue.testIdentifier),
      title: maskQaSensitiveText(title),
    });
  }

  const runArtifacts = [];
  if (payload.artifacts !== undefined) {
    if (!Array.isArray(payload.artifacts)) {
      return { ok: false, error: "실행 단위 증거 자료 목록(artifacts)은 배열이어야 합니다." };
    }

    for (const artifact of payload.artifacts) {
      const artifactResult = validateQaArtifactInput(artifact, now);
      if (!artifactResult.ok) {
        return artifactResult;
      }
      runArtifacts.push(artifactResult.value);
    }
  }

  const unitTestCandidates = normalizeUnitTestCandidates(payload.unitTestCandidates);

  return {
    ok: true,
    value: {
      artifacts: runArtifacts,
      createdBy: maskQaSensitiveText(normalizeOptionalString(payload.createdBy)),
      failedCount,
      finalDecision,
      issueCount: normalizedIssues.length,
      issues: normalizedIssues,
      passedCount,
      scopeDocumentCommitHash,
      scopeDocumentContentHash,
      scopeDocumentPath,
      skippedCount,
      source: sourceResult.source,
      sourceRef: maskQaSensitiveText(normalizeOptionalString(payload.sourceRef)),
      status: normalizedStatus,
      summary: maskQaSensitiveText(normalizeOptionalString(payload.summary)),
      target: maskQaSensitiveText(target),
      totalCount,
      unitTestCandidates,
    },
  };
}

/**
 * 오류 목록을 심각도(높음→중간→낮음), 테스트 식별자, 등록 순서 순으로 정렬한다.
 */
export function sortQaIssues(issues) {
  return [...issues].sort((left, right) => {
    const severityDiff = (SEVERITY_RANK[left.severity] ?? 99) - (SEVERITY_RANK[right.severity] ?? 99);
    if (severityDiff !== 0) {
      return severityDiff;
    }

    const leftIdentifier = (left.testIdentifier ?? "").trim();
    const rightIdentifier = (right.testIdentifier ?? "").trim();
    if (leftIdentifier && rightIdentifier && leftIdentifier !== rightIdentifier) {
      return leftIdentifier.localeCompare(rightIdentifier, "ko");
    }
    if (leftIdentifier && !rightIdentifier) {
      return -1;
    }
    if (!leftIdentifier && rightIdentifier) {
      return 1;
    }

    const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
    const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
    return leftTime - rightTime;
  });
}

/**
 * 오류 상세에 재현 절차·기대 결과·실제 결과가 모두 갖춰졌는지 확인한다.
 */
export function hasSufficientIssueEvidence(issue) {
  if (!issue || typeof issue !== "object") {
    return false;
  }

  return Boolean(
    normalizeOptionalString(issue.reproductionSteps) &&
      normalizeOptionalString(issue.expectedResult) &&
      normalizeOptionalString(issue.actualResult),
  );
}

/**
 * 만료된 증거 자료를 삭제하고 삭제에 성공한 항목만 메타데이터를 갱신한다.
 * 파일 삭제가 실패하면 메타데이터를 임의로 삭제 처리하지 않고 실패 목록에 남긴다.
 */
export async function runExpiredQaArtifactCleanup({
  deleteFile,
  findExpiredArtifacts,
  markArtifactDeleted,
  now = new Date(),
  deleteReason = QA_ARTIFACT_EXPIRED_DELETE_REASON,
}) {
  const expiredArtifacts = await findExpiredArtifacts(now);
  const deletedIds = [];
  const failed = [];

  for (const artifact of expiredArtifacts) {
    try {
      await deleteFile(artifact.filePath);
      await markArtifactDeleted(artifact.id, {
        deleteReason,
        deletedAt: now,
      });
      deletedIds.push(artifact.id);
    } catch (error) {
      failed.push({
        error: error instanceof Error ? error.message : String(error),
        id: artifact.id,
      });
    }
  }

  return {
    deletedCount: deletedIds.length,
    deletedIds,
    failed,
    scannedCount: expiredArtifacts.length,
  };
}

function normalizeOptionalString(value) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseNonNegativeInteger(value) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }

  return value;
}

function normalizeUnitTestCandidates(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((entry) => {
      if (typeof entry === "string") {
        const text = maskQaSensitiveText(normalizeOptionalString(entry));
        return text ? { title: text } : null;
      }

      if (entry && typeof entry === "object") {
        const title = maskQaSensitiveText(normalizeOptionalString(entry.title ?? entry.name ?? entry.target));
        const note = maskQaSensitiveText(normalizeOptionalString(entry.note ?? entry.reason ?? entry.status));
        if (!title) {
          return null;
        }
        return note ? { note, title } : { title };
      }

      return null;
    })
    .filter(Boolean);
}

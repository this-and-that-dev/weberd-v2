import type {
  QaArtifactCaptureScope,
  QaArtifactType,
  QaFinalDecision,
  QaIssueSeverity,
  QaRunSource,
  QaRunStatus,
} from "@prisma/client";

export const qaFinalDecisionLabels: Record<QaFinalDecision, string> = {
  CONDITIONAL_PASS: "조건부 통과",
  FAIL: "실패",
  NEEDS_SCOPE_DOCUMENT: "기준 문서 필요",
  PASS: "통과",
};

export const qaRunSourceLabels: Record<QaRunSource, string> = {
  CODEX_COMMAND: "Codex 명령",
  MANUAL_IMPORT: "수동 가져오기",
  QA_CLI: "QA CLI",
};

export const qaRunStatusLabels: Record<QaRunStatus, string> = {
  COMPLETED: "완료",
  ERROR: "저장 오류",
  RUNNING: "실행 중",
};

export const qaIssueSeverityLabels: Record<QaIssueSeverity, string> = {
  HIGH: "높음",
  LOW: "낮음",
  MEDIUM: "중간",
};

export const qaArtifactTypeLabels: Record<QaArtifactType, string> = {
  CONSOLE_LOG: "콘솔 로그",
  NETWORK_LOG: "네트워크 로그",
  SCREENSHOT: "스크린샷",
  TRACE: "Playwright trace",
};

export const qaArtifactCaptureScopeLabels: Record<QaArtifactCaptureScope, string> = {
  FULL: "전체 화면 캡처",
  LOG_ONLY: "로그/트레이스",
  PARTIAL: "부분 캡처",
};

export function formatQaDateTime(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("ko-KR", {
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Seoul",
    year: "numeric",
  }).format(date);
}

export function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function summarizeShortText(value: string | null | undefined, maxLength = 90) {
  if (!value) {
    return "-";
  }

  const singleLine = value.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLength) {
    return singleLine;
  }

  return `${singleLine.slice(0, maxLength)}…`;
}

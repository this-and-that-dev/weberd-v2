"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatDashboardDateTime } from "@/features/dashboard/dashboard-date-format.mjs";

type ProjectSaveStatus = "idle" | "saving" | "saved" | "retrying" | "error" | "offline";
type ProjectSaveStatusEventType = "start" | "success" | "retry" | "error" | "offline";

type ProjectSaveStatusEventDetail = {
  attempt?: number;
  maxAttempts?: number;
  projectId: string;
  retryAction?: () => Promise<unknown>;
  showSaved?: boolean;
  type: ProjectSaveStatusEventType;
};

type ProjectSaveTrackingOptions = {
  diagramId?: string;
  errorCode?: string;
  folderId?: string;
  operation?: string;
  pendingDelayMs?: number;
  targetId?: string;
  targetType?: string;
};

const projectSaveStatusEventName = "weberd:project-save-status";
const minimumSavingVisibleMs = 800;
const savedVisibleMs = 1600;
const retryDelayMsList = [3000, 5000, 10000];

export function trackProjectSave(
  projectId: string,
  action: () => void | Promise<unknown>,
  options: ProjectSaveTrackingOptions = {},
) {
  let didShowPending = false;
  let pendingTimer: number | null = null;

  const clearPendingTimer = () => {
    if (!pendingTimer || typeof window === "undefined") {
      return;
    }

    window.clearTimeout(pendingTimer);
    pendingTimer = null;
  };

  const showPending = () => {
    if (isStaleProjectSavePath(projectId)) {
      clearPendingTimer();
      return;
    }

    didShowPending = true;
    notifyProjectSaveStatus(projectId, "start");
  };

  if (isStaleProjectSavePath(projectId)) {
    return reportStaleProjectSaveAction(projectId, options);
  }

  if (options.pendingDelayMs && typeof window !== "undefined") {
    pendingTimer = window.setTimeout(showPending, options.pendingDelayMs);
  } else {
    showPending();
  }

  return runProjectSaveWithRetries({
    action,
    clearPendingTimer,
    didShowPending: () => didShowPending,
    options,
    projectId,
    showPending,
  });
}

export function runProjectSave(
  projectId: string,
  action: () => void | Promise<unknown>,
  options: ProjectSaveTrackingOptions = {},
) {
  void trackProjectSave(projectId, action, options).catch(() => undefined);
}

export function ProjectSaveStatusIndicator({
  canEdit,
  idleText,
  projectId,
}: {
  canEdit: boolean;
  idleText?: string;
  projectId: string;
}) {
  const [pendingCount, setPendingCount] = useState(0);
  const [status, setStatus] = useState<ProjectSaveStatus>("idle");
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [retryAction, setRetryAction] = useState<(() => Promise<unknown>) | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const savingStartedAtRef = useRef(0);

  useEffect(() => {
    if (!canEdit) {
      return;
    }

    function clearSettleTimer() {
      if (!settleTimerRef.current) {
        return;
      }

      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    function hideSavingAfterMinimumDelay() {
      const elapsedMs = Date.now() - savingStartedAtRef.current;
      const remainingMs = Math.max(0, minimumSavingVisibleMs - elapsedMs);

      clearSettleTimer();
      settleTimerRef.current = window.setTimeout(() => {
        setStatus((currentStatus) => (currentStatus === "error" ? "error" : "saved"));
        settleTimerRef.current = window.setTimeout(() => {
          setStatus((currentStatus) => (currentStatus === "saved" ? "idle" : currentStatus));
        }, savedVisibleMs);
      }, remainingMs);
    }

    function handleSaveStatus(event: Event) {
      const detail = (event as CustomEvent<ProjectSaveStatusEventDetail>).detail;

      if (!detail || detail.projectId !== projectId) {
        return;
      }

      if (detail.type === "offline") {
        clearSettleTimer();
        setStatus("offline");
        return;
      }

      if (detail.type === "start") {
        clearSettleTimer();
        setRetryAttempt(0);
        setRetryAction(null);
        setPendingCount((current) => {
          if (current === 0) {
            savingStartedAtRef.current = Date.now();
          }

          return current + 1;
        });
        setStatus("saving");
        return;
      }

      if (detail.type === "retry") {
        clearSettleTimer();
        setRetryAttempt(detail.attempt ?? 0);
        setStatus("retrying");
        return;
      }

      setPendingCount((current) => {
        const nextCount = Math.max(0, current - 1);

        if (detail.type === "error") {
          setRetryAction(() => detail.retryAction ?? null);
          setStatus("error");
          return nextCount;
        }

        setLastSavedAt(new Date());
        setRetryAction(null);
        setRetryAttempt(0);
        if (nextCount === 0) {
          if (detail.showSaved === false) {
            setStatus("idle");
          } else {
            hideSavingAfterMinimumDelay();
          }
        }

        return nextCount;
      });
    }

    function handleOffline() {
      clearSettleTimer();
      setStatus("offline");
    }

    function handleOnline() {
      setStatus((currentStatus) => (currentStatus === "offline" ? "idle" : currentStatus));
    }

    window.addEventListener(projectSaveStatusEventName, handleSaveStatus);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      clearSettleTimer();
      window.removeEventListener(projectSaveStatusEventName, handleSaveStatus);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [canEdit, projectId]);

  const lastSavedText = lastSavedAt ? `마지막 수정 · ${formatDashboardDateTime(lastSavedAt)}` : idleText;

  if (!canEdit || status === "idle") {
    return lastSavedText ? <span className="min-w-0 truncate text-xs font-medium text-text-muted">{lastSavedText}</span> : null;
  }

  const visibleStatus =
    status === "retrying" || status === "saved" || status === "error" || status === "offline"
      ? status
      : pendingCount > 0
        ? "saving"
        : status;
  const statusConfig = {
    error: {
      className: "text-red-600",
      icon: <AlertCircle size={13} strokeWidth={2.25} aria-hidden className="shrink-0" />,
      label: "저장 실패 · 다시 시도 필요",
    },
    retrying: {
      className: "text-red-600",
      icon: <AlertCircle size={13} strokeWidth={2.25} aria-hidden className="shrink-0" />,
      label: `저장 실패 · 재시도 중 ${retryAttempt}/${retryDelayMsList.length}`,
    },
    saved: {
      className: "text-emerald-600",
      icon: <span className="size-2.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />,
      label: "저장됨 · 방금",
    },
    offline: {
      className: "text-amber-700",
      icon: <AlertCircle size={13} strokeWidth={2.25} aria-hidden className="shrink-0" />,
      label: "오프라인 · 저장할 수 없음",
    },
    saving: {
      className: "text-text-secondary",
      icon: (
        <span className="relative flex size-2.5 shrink-0" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-30" />
          <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
        </span>
      ),
      label: "변경사항 저장 중",
    },
  }[visibleStatus];

  return (
    <span
      aria-live="polite"
      className={`inline-flex min-w-0 items-center gap-1 text-xs font-semibold ${statusConfig.className}`}
    >
      {statusConfig.icon}
      <span className="min-w-0 truncate">{statusConfig.label}</span>
      {visibleStatus === "error" && retryAction ? (
        <button
          aria-label="자동 저장 다시 시도"
          className="ml-1 inline-flex h-5 shrink-0 items-center gap-0.5 rounded-sm border border-red-200 px-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
          title="자동 저장 다시 시도"
          type="button"
          onMouseDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const nextRetryAction = retryAction;
            setRetryAction(null);
            void nextRetryAction();
          }}
        >
          <RotateCcw size={11} aria-hidden />
          재시도
        </button>
      ) : null}
    </span>
  );
}

async function runProjectSaveWithRetries({
  action,
  clearPendingTimer,
  didShowPending,
  options,
  projectId,
  showPending,
}: {
  action: () => void | Promise<unknown>;
  clearPendingTimer: () => void;
  didShowPending: () => boolean;
  options: ProjectSaveTrackingOptions;
  projectId: string;
  showPending: () => void;
}) {
  let didReportStaleSave = false;

  for (let failedAttempt = 0; failedAttempt <= retryDelayMsList.length; failedAttempt += 1) {
    if (isStaleProjectSavePath(projectId)) {
      clearPendingTimer();
      if (didShowPending()) {
        notifyProjectSaveStatus(projectId, "success", {
          showSaved: false,
        });
      }

      if (!didReportStaleSave) {
        didReportStaleSave = true;
        await reportStaleProjectSaveAction(projectId, options);
      }

      return;
    }

    try {
      const result = await Promise.resolve().then(action);
      clearPendingTimer();
      notifyProjectSaveStatus(projectId, "success", {
        showSaved: didShowPending(),
      });
      return result;
    } catch (error) {
      clearPendingTimer();

      if (isBrowserOffline()) {
        notifyProjectSaveStatus(projectId, "offline");
        throw error;
      }

      if (!didShowPending()) {
        showPending();
      }

      if (failedAttempt < retryDelayMsList.length) {
        notifyProjectSaveStatus(projectId, "retry", {
          attempt: failedAttempt + 1,
          maxAttempts: retryDelayMsList.length,
        });
        await wait(retryDelayMsList[failedAttempt]);
        continue;
      }

      notifyProjectSaveStatus(projectId, "error", {
        retryAction: () => trackProjectSave(projectId, action, options),
      });
      await reportProjectDiagnosticLog(projectId, error, options);
      console.error(error);
      throw error;
    }
  }
}

export async function reportProjectDiagnosticLog(projectId: string, error: unknown, options: ProjectSaveTrackingOptions) {
  if (typeof window === "undefined") {
    return;
  }

  const message = getDiagnosticErrorSummary(error);

  await fetch(`/api/projects/${encodeURIComponent(projectId)}/diagnostics`, {
    body: JSON.stringify({
      category: "SAVE",
      diagramId: options.diagramId,
      errorCode: options.errorCode ?? getDiagnosticErrorCode(error),
      folderId: options.folderId,
      level: "ERROR",
      message,
      operation: options.operation ?? "PROJECT_SAVE",
      targetId: options.targetId,
      targetType: options.targetType,
      urlPath: window.location.pathname,
    }),
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
    },
    method: "POST",
  }).catch(() => undefined);
}

export function getProjectSaveFailureMessage(error: unknown, fallback = "저장 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.") {
  const rawMessage = error instanceof Error ? error.message : "";

  if (!rawMessage || isMaskedNextServerActionError(rawMessage)) {
    return fallback;
  }

  return rawMessage;
}

function isStaleProjectSavePath(projectId: string) {
  if (typeof window === "undefined") {
    return false;
  }

  const pathname = window.location.pathname;
  const encodedProjectId = encodeURIComponent(projectId);
  const projectDetailPath = `/projects/${encodedProjectId}`;

  if (pathname === projectDetailPath || pathname.startsWith(`${projectDetailPath}/`)) {
    return false;
  }

  if (pathname === "/projects" || pathname.startsWith("/projects/")) {
    return true;
  }

  return false;
}

function reportStaleProjectSaveAction(projectId: string, options: ProjectSaveTrackingOptions) {
  return reportProjectDiagnosticLog(
    projectId,
    new Error("프로젝트 상세 화면을 벗어난 뒤 예약된 저장이 실행되어 취소했습니다."),
    {
      ...options,
      errorCode: "STALE_PROJECT_SAVE_ACTION",
    },
  );
}

function getDiagnosticErrorCode(error: unknown) {
  const rawMessage = error instanceof Error ? error.message : "";
  const digest = getDiagnosticDigest(error);

  if (typeof window !== "undefined" && !window.navigator.onLine) {
    return "CLIENT_OFFLINE";
  }

  if (isMaskedNextServerActionError(rawMessage)) {
    return digest ? `NEXT_SERVER_ACTION_MASKED:${digest}` : "NEXT_SERVER_ACTION_MASKED";
  }

  if (/fetch failed|network|load failed|failed to fetch/i.test(rawMessage)) {
    return "CLIENT_NETWORK_ERROR";
  }

  const name = error instanceof Error && error.name ? normalizeDiagnosticCodePart(error.name) : "UNKNOWN";
  return `CLIENT_${name}`.slice(0, 80);
}

function getDiagnosticErrorSummary(error: unknown) {
  const name = error instanceof Error && error.name ? error.name : "Error";
  const rawMessage = error instanceof Error && error.message ? error.message : "저장 작업이 실패했습니다.";
  const digest = getDiagnosticDigest(error);
  const browserOnline = typeof window !== "undefined" ? window.navigator.onLine : null;
  const readableMessage = isMaskedNextServerActionError(rawMessage)
    ? "서버 액션 오류가 Next.js 운영 빌드에서 마스킹되었습니다. 서버 로그 또는 같은 시간대 서버 진단 로그를 확인하세요."
    : `${name}: ${rawMessage}`;
  const parts = [
    readableMessage,
    digest ? `digest=${digest}` : null,
    browserOnline !== null ? `browserOnline=${browserOnline ? "true" : "false"}` : null,
  ].filter((part): part is string => Boolean(part));

  return parts.join(" | ");
}

function isMaskedNextServerActionError(message: string) {
  return message.includes("Server Components render") || message.includes("omitted in production builds");
}

function normalizeDiagnosticCodePart(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9_:-]/g, "_");
}

function getDiagnosticDigest(error: unknown) {
  const errorRecord = error && typeof error === "object" ? error as Record<string, unknown> : null;
  return typeof errorRecord?.digest === "string" ? normalizeDiagnosticCodePart(errorRecord.digest).slice(0, 32) : null;
}

function isBrowserOffline() {
  return typeof window !== "undefined" && !window.navigator.onLine;
}

function wait(delayMs: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, delayMs);
  });
}

function notifyProjectSaveStatus(
  projectId: string,
  type: ProjectSaveStatusEventType,
  detail: Omit<ProjectSaveStatusEventDetail, "projectId" | "type"> = {},
) {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(
    new CustomEvent<ProjectSaveStatusEventDetail>(projectSaveStatusEventName, {
      detail: {
        ...detail,
        projectId,
        type,
      },
    }),
  );
}

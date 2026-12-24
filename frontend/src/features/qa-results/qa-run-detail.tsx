"use client";

import type {
  QaArtifactCaptureScope,
  QaArtifactType,
  QaFinalDecision,
  QaIssueSeverity,
  QaRunSource,
  QaRunStatus,
} from "@prisma/client";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileCode2,
  Image as ImageIcon,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { useState } from "react";
import { LoadingLink } from "@/components/ui/loading-link";
import {
  formatFileSize,
  formatQaDateTime,
  qaArtifactCaptureScopeLabels,
  qaArtifactTypeLabels,
  qaIssueSeverityLabels,
  qaRunSourceLabels,
  qaRunStatusLabels,
  summarizeShortText,
} from "@/features/qa-results/qa-results-format";
import { QaDecisionBadge } from "@/features/qa-results/qa-results-list";
import { hasSufficientIssueEvidence, type QaUnitTestCandidate } from "@/features/qa-results/qa-results-policy.mjs";

export type QaArtifactView = {
  captureScope: QaArtifactCaptureScope;
  createdAt: string;
  deleteReason: string | null;
  deletedAt: string | null;
  expiresAt: string;
  fileSizeBytes: number;
  id: string;
  metadata: Record<string, unknown> | null;
  mimeType: string;
  qaRunId: string;
  title: string;
  type: QaArtifactType;
};

export type QaIssueView = {
  actualResult: string | null;
  artifacts: QaArtifactView[];
  consoleErrorSummary: string | null;
  createdAt: string;
  expectedResult: string | null;
  id: string;
  isE2eTestCandidate: boolean;
  isIntegrationTestCandidate: boolean;
  needsUnitTest: boolean;
  networkErrorSummary: string | null;
  reproductionSteps: string | null;
  severity: QaIssueSeverity;
  targetArea: string | null;
  testIdentifier: string | null;
  title: string;
};

export type QaRunDetailView = {
  createdAt: string;
  createdBy: string | null;
  failedCount: number;
  finalDecision: QaFinalDecision;
  id: string;
  issueCount: number;
  issues: QaIssueView[];
  passedCount: number;
  runLevelArtifacts: QaArtifactView[];
  scopeDocumentCommitHash: string | null;
  scopeDocumentContentHash: string | null;
  scopeDocumentPath: string | null;
  skippedCount: number;
  source: QaRunSource;
  sourceRef: string | null;
  status: QaRunStatus;
  summary: string | null;
  target: string;
  totalCount: number;
  unitTestCandidates: QaUnitTestCandidate[];
};

export function QaRunDetail({ run }: { run: QaRunDetailView }) {
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(run.issues[0]?.id ?? null);
  const selectedIssue = run.issues.find((issue) => issue.id === selectedIssueId) ?? null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <LoadingLink
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-text-primary"
          href="/qa-results"
          loadingDescription="QA 실행 목록으로 이동하고 있습니다."
        >
          <ArrowLeft aria-hidden size={15} />
          <span>QA 실행 목록으로 돌아가기</span>
        </LoadingLink>
        <div className="flex items-center gap-2">
          <span className="rounded border border-border-subtle bg-surface-muted px-2 py-0.5 text-xs text-text-secondary">
            {qaRunSourceLabels[run.source]}
          </span>
          <QaDecisionBadge decision={run.finalDecision} />
        </div>
      </div>

      {/* 상단 요약 */}
      <section className="rounded-md border border-border-subtle bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-text-primary">{run.target}</h1>
            <p className="mt-1 text-xs text-text-muted">
              생성 시각: {formatQaDateTime(run.createdAt)} · 저장 상태: {qaRunStatusLabels[run.status]}
              {run.createdBy ? ` · 작성 주체: ${run.createdBy}` : ""}
              {run.sourceRef ? ` · 참조: ${run.sourceRef}` : ""}
            </p>
          </div>
        </div>

        {/* 테스트 수 / 오류 건수 지표 — failedCount와 issueCount를 분리해 혼동을 막는다. */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <MetricBox label="전체 테스트 수" value={run.totalCount} />
          <MetricBox label="성공 수" tone="success" value={run.passedCount} />
          <MetricBox label="실패 테스트 수" tone="danger" value={run.failedCount} />
          <MetricBox label="오류 건수" tone="primary" value={run.issueCount} />
          <MetricBox label="미실행 수" tone="muted" value={run.skippedCount} />
        </div>

        {/* 기준 문서 추적 정보 */}
        <div className="mt-4 rounded-md border border-border-subtle bg-surface-muted/60 p-3 text-xs">
          <p className="font-semibold text-text-primary">기준 문서</p>
          {run.scopeDocumentPath ? (
            <dl className="mt-2 grid gap-1.5 sm:grid-cols-3">
              <div>
                <dt className="text-text-muted">경로</dt>
                <dd className="mt-0.5 break-all font-mono text-text-primary">{run.scopeDocumentPath}</dd>
              </div>
              <div>
                <dt className="text-text-muted">커밋 해시</dt>
                <dd className="mt-0.5 break-all font-mono text-text-primary">{run.scopeDocumentCommitHash || "-"}</dd>
              </div>
              <div>
                <dt className="text-text-muted">내용 해시</dt>
                <dd className="mt-0.5 break-all font-mono text-text-primary">{run.scopeDocumentContentHash || "-"}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-1 font-medium text-warning">
              기준 문서 필요 — 관련 기획 문서를 특정할 수 없어 최종 판단을 확정하지 않았습니다.
            </p>
          )}
        </div>

        {run.summary ? (
          <div className="mt-4">
            <h2 className="text-sm font-semibold text-text-primary">취합 요약</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm text-text-secondary">{run.summary}</p>
          </div>
        ) : null}

        {run.unitTestCandidates.length > 0 ? (
          <div className="mt-4 border-t border-border-subtle pt-4">
            <h2 className="text-sm font-semibold text-text-primary">
              확인한 단위 테스트 후보 ({run.unitTestCandidates.length})
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              {run.unitTestCandidates.map((candidate, index) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-2 rounded border border-border-subtle bg-surface-muted/40 px-3 py-2"
                  key={`${candidate.title}-${index}`}
                >
                  <span className="font-medium text-text-primary">{candidate.title}</span>
                  {candidate.note ? <span className="text-xs text-text-secondary">{candidate.note}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {run.runLevelArtifacts.length > 0 ? (
          <div className="mt-4 border-t border-border-subtle pt-4">
            <h2 className="text-sm font-semibold text-text-primary">실행 단위 증거 자료</h2>
            <div className="mt-2 space-y-2">
              {run.runLevelArtifacts.map((artifact) => (
                <QaArtifactCard artifact={artifact} key={artifact.id} />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* 오류 목록 + 오류 상세 */}
      <section className="rounded-md border border-border-subtle bg-surface p-5">
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <h2 className="text-base font-semibold text-text-primary">오류 목록 ({run.issues.length}건)</h2>
          <span className="text-xs text-text-muted">심각도 높음 순으로 정렬됩니다.</span>
        </div>

        {run.issues.length === 0 ? (
          <div className="py-10 text-center text-sm text-text-muted">등록된 오류가 없습니다.</div>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="overflow-x-auto rounded-md border border-border-subtle">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface-muted text-xs font-semibold text-text-secondary">
                    <th className="px-3 py-2.5">심각도</th>
                    <th className="px-3 py-2.5">오류 / 재현 요약</th>
                    <th className="px-3 py-2.5">테스트 후보</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {run.issues.map((issue) => {
                    const isSelected = issue.id === selectedIssue?.id;
                    return (
                      <tr
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-accent-muted/60" : "hover:bg-surface-muted/70"
                        }`}
                        key={issue.id}
                        onClick={() => setSelectedIssueId(issue.id)}
                      >
                        <td className="whitespace-nowrap px-3 py-3 align-top">
                          <QaSeverityBadge severity={issue.severity} />
                        </td>
                        <td className="px-3 py-3 align-top">
                          <button
                            className="text-left font-medium text-text-primary hover:underline"
                            onClick={() => setSelectedIssueId(issue.id)}
                            type="button"
                          >
                            {issue.title}
                          </button>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-text-muted">
                            {issue.testIdentifier ? <span className="font-mono">{issue.testIdentifier}</span> : null}
                            {issue.targetArea ? <span>{issue.targetArea}</span> : null}
                          </div>
                          <p className="mt-1 text-xs text-text-secondary">
                            {summarizeShortText(issue.reproductionSteps, 72)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 align-top">
                          <div className="flex flex-col gap-1 text-[11px]">
                            <CandidateTag active={issue.needsUnitTest} label="단위 테스트" />
                            <CandidateTag active={issue.isIntegrationTestCandidate} label="통합 후보" />
                            <CandidateTag active={issue.isE2eTestCandidate} label="E2E 후보" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedIssue ? <QaIssueDetailPanel issue={selectedIssue} /> : null}
          </div>
        )}
      </section>
    </div>
  );
}

function QaIssueDetailPanel({ issue }: { issue: QaIssueView }) {
  const hasEvidence = hasSufficientIssueEvidence(issue);

  return (
    <div className="flex flex-col gap-4 rounded-md border border-border-subtle bg-surface-muted/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border-subtle pb-3">
        <div>
          <div className="flex items-center gap-2">
            <QaSeverityBadge severity={issue.severity} />
            {issue.testIdentifier ? (
              <span className="font-mono text-xs text-text-muted">{issue.testIdentifier}</span>
            ) : null}
          </div>
          <h3 className="mt-1.5 text-base font-semibold text-text-primary">{issue.title}</h3>
          {issue.targetArea ? <p className="mt-0.5 text-xs text-text-secondary">대상: {issue.targetArea}</p> : null}
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <CandidateTag active={issue.needsUnitTest} label="단위 테스트 추가 필요" />
          <CandidateTag active={issue.isIntegrationTestCandidate} label="통합 테스트 후보" />
          <CandidateTag active={issue.isE2eTestCandidate} label="E2E 테스트 후보" />
        </div>
      </div>

      {!hasEvidence ? (
        <div
          className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
          role="alert"
        >
          <ShieldAlert aria-hidden className="mt-0.5 shrink-0" size={15} />
          <span>재현 절차, 기대 결과, 실제 결과가 비어 있어 최종 QA 판단 근거로 충분하지 않습니다.</span>
        </div>
      ) : null}

      <DetailBlock label="재현 절차" value={issue.reproductionSteps} />
      <DetailBlock label="기대 결과" value={issue.expectedResult} />
      <DetailBlock label="실제 결과" value={issue.actualResult} />

      <div className="grid gap-3 sm:grid-cols-2">
        <DetailBlock label="콘솔 오류 요약" mono value={issue.consoleErrorSummary} />
        <DetailBlock label="네트워크 오류 요약" mono value={issue.networkErrorSummary} />
      </div>

      <div className="border-t border-border-subtle pt-3">
        <h4 className="text-xs font-semibold text-text-primary">연결된 증거 자료 ({issue.artifacts.length})</h4>
        {issue.artifacts.length === 0 ? (
          <p className="mt-1.5 text-xs text-text-muted">연결된 증거 자료가 없습니다.</p>
        ) : (
          <div className="mt-2 space-y-2">
            {issue.artifacts.map((artifact) => (
              <QaArtifactCard artifact={artifact} key={artifact.id} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function QaArtifactCard({ artifact }: { artifact: QaArtifactView }) {
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [logContent, setLogContent] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [isLoadingLog, setIsLoadingLog] = useState(false);

  const apiUrl = `/api/qa-results/${encodeURIComponent(artifact.qaRunId)}/artifacts/${encodeURIComponent(artifact.id)}`;
  const fullCaptureReason =
    artifact.metadata && typeof artifact.metadata.fullCaptureReason === "string"
      ? artifact.metadata.fullCaptureReason
      : null;
  const logSummary =
    artifact.metadata && typeof artifact.metadata.summary === "string" ? artifact.metadata.summary : null;

  if (artifact.deletedAt) {
    return (
      <div className="rounded-md border border-border-subtle bg-surface px-3 py-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-text-primary">
            [{qaArtifactTypeLabels[artifact.type]}] {artifact.title}
          </span>
          <span className="rounded bg-surface-muted px-2 py-0.5 font-medium text-text-muted">
            보관 기간 만료로 삭제됨
          </span>
        </div>
        <p className="mt-1 text-text-muted">
          삭제 시각: {formatQaDateTime(artifact.deletedAt)}
          {artifact.deleteReason ? ` · 사유: ${artifact.deleteReason}` : ""}
        </p>
      </div>
    );
  }

  async function toggleLogPreview() {
    const nextOpen = !isLogOpen;
    setIsLogOpen(nextOpen);

    if (!nextOpen || logContent !== null || isLoadingLog) {
      return;
    }

    setIsLoadingLog(true);
    setLogError(null);
    try {
      const response = await fetch(apiUrl, { cache: "no-store" });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "로그 내용을 불러오지 못했습니다.");
      }
      setLogContent(await response.text());
    } catch (error) {
      setLogError(error instanceof Error ? error.message : "로그 내용을 불러오지 못했습니다.");
    } finally {
      setIsLoadingLog(false);
    }
  }

  return (
    <div className="rounded-md border border-border-subtle bg-surface px-3 py-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {artifact.type === "SCREENSHOT" ? (
            <ImageIcon aria-hidden className="shrink-0 text-text-secondary" size={14} />
          ) : artifact.type === "TRACE" ? (
            <FileCode2 aria-hidden className="shrink-0 text-text-secondary" size={14} />
          ) : (
            <Terminal aria-hidden className="shrink-0 text-text-secondary" size={14} />
          )}
          <span className="truncate font-medium text-text-primary">
            [{qaArtifactTypeLabels[artifact.type]}] {artifact.title}
          </span>
        </div>
        <div className="flex items-center gap-2 text-text-muted">
          <span>{qaArtifactCaptureScopeLabels[artifact.captureScope]}</span>
          <span>{formatFileSize(artifact.fileSizeBytes)}</span>
        </div>
      </div>

      {artifact.type === "SCREENSHOT" && artifact.captureScope === "FULL" && fullCaptureReason ? (
        <p className="mt-1 text-text-secondary">전체 캡처 사유: {fullCaptureReason}</p>
      ) : null}

      {artifact.type === "SCREENSHOT" ? (
        <div className="mt-2 space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={artifact.title}
            className="max-h-56 rounded border border-border-subtle object-contain"
            loading="lazy"
            src={apiUrl}
          />
          <div>
            <a
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
              href={apiUrl}
              rel="noreferrer"
              target="_blank"
            >
              <ExternalLink aria-hidden size={12} />
              <span>원본 스크린샷 열기</span>
            </a>
          </div>
        </div>
      ) : null}

      {artifact.type === "TRACE" ? (
        <div className="mt-2">
          <a
            className="inline-flex items-center gap-1 rounded border border-border-subtle px-2.5 py-1 font-medium text-text-primary hover:bg-surface-muted"
            href={apiUrl}
          >
            <Download aria-hidden size={12} />
            <span>Playwright trace 다운로드</span>
          </a>
        </div>
      ) : null}

      {artifact.type === "CONSOLE_LOG" || artifact.type === "NETWORK_LOG" ? (
        <div className="mt-2">
          {logSummary ? <p className="text-text-secondary">요약: {logSummary}</p> : null}
          <button
            className="mt-1.5 inline-flex items-center gap-1 font-medium text-accent hover:underline"
            onClick={() => void toggleLogPreview()}
            type="button"
          >
            {isLogOpen ? <ChevronDown aria-hidden size={13} /> : <ChevronRight aria-hidden size={13} />}
            <span>{isLogOpen ? "로그 전문 접기" : "로그 전문 펼쳐보기"}</span>
          </button>
          {isLogOpen ? (
            <div className="mt-2">
              {isLoadingLog ? (
                <p className="text-text-muted">로그를 불러오는 중입니다...</p>
              ) : logError ? (
                <p className="text-danger">{logError}</p>
              ) : (
                <pre className="max-h-60 overflow-auto rounded border border-border-subtle bg-surface-muted p-2 font-mono text-[11px] leading-relaxed text-text-primary">
                  {logContent || "로그 내용이 비어 있습니다."}
                </pre>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function MetricBox({
  label,
  tone = "default",
  value,
}: {
  label: string;
  tone?: "danger" | "default" | "muted" | "primary" | "success";
  value: number;
}) {
  const toneClass = {
    danger: "text-danger",
    default: "text-text-primary",
    muted: "text-text-muted",
    primary: "text-accent",
    success: "text-success",
  }[tone];

  return (
    <div className="rounded-md border border-border-subtle bg-surface-muted/40 px-3 py-2.5">
      <p className="text-xs text-text-muted">{label}</p>
      <p className={`mt-1 font-mono text-xl font-bold ${toneClass}`}>{value}</p>
    </div>
  );
}

function DetailBlock({ label, mono = false, value }: { label: string; mono?: boolean; value: string | null }) {
  return (
    <div>
      <p className="text-xs font-semibold text-text-secondary">{label}</p>
      <div
        className={`mt-1 whitespace-pre-wrap rounded border border-border-subtle bg-surface px-3 py-2 text-xs text-text-primary ${
          mono ? "font-mono" : ""
        }`}
      >
        {value || <span className="text-text-muted">기록된 내용이 없습니다.</span>}
      </div>
    </div>
  );
}

function QaSeverityBadge({ severity }: { severity: QaIssueSeverity }) {
  const styleMap: Record<QaIssueSeverity, string> = {
    HIGH: "border-red-200 bg-red-50 text-red-700",
    LOW: "border-slate-200 bg-slate-100 text-slate-700",
    MEDIUM: "border-amber-200 bg-amber-50 text-amber-800",
  };

  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${styleMap[severity]}`}>
      <AlertCircle aria-hidden size={12} />
      <span>{qaIssueSeverityLabels[severity]}</span>
    </span>
  );
}

function CandidateTag({ active, label }: { active: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium ${
        active
          ? "border border-blue-200 bg-blue-50 text-blue-700"
          : "border border-border-subtle bg-surface-muted text-text-muted"
      }`}
    >
      {label}: {active ? "예" : "아니오"}
    </span>
  );
}

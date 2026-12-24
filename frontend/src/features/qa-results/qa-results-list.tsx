"use client";

import type { QaFinalDecision, QaRunSource, QaRunStatus } from "@prisma/client";
import { AlertTriangle, CheckCircle2, FileWarning, Search, XCircle } from "lucide-react";
import { useState } from "react";
import { LoadingLink } from "@/components/ui/loading-link";
import {
  formatQaDateTime,
  qaFinalDecisionLabels,
  qaRunSourceLabels,
} from "@/features/qa-results/qa-results-format";

export type QaRunListItemView = {
  createdAt: string;
  createdBy: string | null;
  failedCount: number;
  finalDecision: QaFinalDecision;
  id: string;
  issueCount: number;
  passedCount: number;
  scopeDocumentPath: string | null;
  skippedCount: number;
  source: QaRunSource;
  status: QaRunStatus;
  target: string;
  totalCount: number;
};

type QaResultsListProps = {
  items: QaRunListItemView[];
  searchParams: {
    decision?: string;
    q?: string;
    source?: string;
  };
};

export function QaResultsList({ items, searchParams }: QaResultsListProps) {
  const [runs, setRuns] = useState(items);
  const [filters, setFilters] = useState({
    decision: searchParams.decision ?? "",
    q: searchParams.q ?? "",
    source: searchParams.source ?? "",
  });
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function searchRuns(nextFilters = filters) {
    setIsSearching(true);
    setErrorMessage("");

    const params = new URLSearchParams();
    if (nextFilters.q.trim()) {
      params.set("q", nextFilters.q.trim());
    }
    if (nextFilters.decision) {
      params.set("decision", nextFilters.decision);
    }
    if (nextFilters.source) {
      params.set("source", nextFilters.source);
    }

    try {
      const response = await fetch(`/api/qa-results?${params.toString()}`, {
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        throw new Error("QA 실행 목록을 불러오지 못했습니다.");
      }

      const payload = (await response.json()) as { items: QaRunListItemView[] };
      setRuns(payload.items);
      const query = params.toString();
      history.replaceState(null, "", query ? `/qa-results?${query}` : "/qa-results");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "QA 실행 목록을 불러오지 못했습니다.");
    } finally {
      setIsSearching(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void searchRuns();
  }

  function updateFilter(name: "decision" | "source", value: string) {
    const nextFilters = { ...filters, [name]: value };
    setFilters(nextFilters);
    void searchRuns(nextFilters);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <header className="border-b border-border-subtle pb-4">
        <h1 className="text-2xl font-bold text-text-primary">QA 결과 조회</h1>
        <p className="mt-2 text-sm text-text-secondary">
          QA 리드 에이전트가 취합한 실행 결과, 오류 목록, 단위 테스트 후보와 증거 자료를 확인합니다.
        </p>
      </header>

      <form
        className="grid gap-2 rounded-md border border-border-subtle bg-surface p-3 md:grid-cols-[minmax(0,1fr)_170px_170px_auto]"
        onSubmit={handleSubmit}
      >
        <label className="relative flex items-center">
          <span className="sr-only">테스트 대상 또는 기준 문서 검색</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 text-text-muted" size={15} />
          <input
            className="h-10 w-full rounded-md border border-border-subtle bg-surface pl-9 pr-3 text-sm text-text-primary"
            name="q"
            onChange={(event) => setFilters((prev) => ({ ...prev, q: event.target.value }))}
            placeholder="테스트 대상, 기준 문서 경로 검색"
            value={filters.q}
          />
        </label>

        <select
          aria-label="최종 판단 필터"
          className="h-10 rounded-md border border-border-subtle bg-surface px-3 text-sm text-text-primary"
          name="decision"
          onChange={(event) => updateFilter("decision", event.target.value)}
          value={filters.decision}
        >
          <option value="">최종 판단 전체</option>
          {Object.entries(qaFinalDecisionLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          aria-label="생성 주체 필터"
          className="h-10 rounded-md border border-border-subtle bg-surface px-3 text-sm text-text-primary"
          name="source"
          onChange={(event) => updateFilter("source", event.target.value)}
          value={filters.source}
        >
          <option value="">생성 주체 전체</option>
          {Object.entries(qaRunSourceLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <button
          className="h-10 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSearching}
          type="submit"
        >
          {isSearching ? "조회 중" : "검색"}
        </button>
      </form>

      {errorMessage ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {errorMessage}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-md border border-border-subtle bg-surface">
        {runs.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-text-muted">등록된 QA 실행 결과가 없습니다.</div>
        ) : (
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-muted text-xs font-semibold text-text-secondary">
                <th className="px-4 py-3">실행 일시</th>
                <th className="px-4 py-3">테스트 대상</th>
                <th className="px-4 py-3">기준 문서</th>
                <th className="px-3 py-3 text-right">전체</th>
                <th className="px-3 py-3 text-right">성공</th>
                <th className="px-3 py-3 text-right">실패 테스트</th>
                <th className="px-3 py-3 text-right">오류 건수</th>
                <th className="px-3 py-3 text-right">미실행</th>
                <th className="px-4 py-3">최종 판단</th>
                <th className="px-4 py-3">생성 주체</th>
                <th className="px-4 py-3 text-right">상세</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {runs.map((run) => (
                <tr className="h-12 transition hover:bg-surface-muted/70" key={run.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">
                    {formatQaDateTime(run.createdAt)}
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-3 font-medium text-text-primary" title={run.target}>
                    {run.target}
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-3 font-mono text-xs text-text-secondary">
                    {run.scopeDocumentPath ? (
                      <span title={run.scopeDocumentPath}>{run.scopeDocumentPath}</span>
                    ) : (
                      <span className="font-sans font-medium text-warning">기준 문서 필요</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs">{run.totalCount}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-success">{run.passedCount}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-danger">{run.failedCount}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-text-primary">
                    {run.issueCount}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-text-muted">{run.skippedCount}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <QaDecisionBadge decision={run.finalDecision} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-text-secondary">
                    {qaRunSourceLabels[run.source]}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <LoadingLink
                      className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-surface px-3 text-xs font-medium text-text-primary hover:bg-surface-muted"
                      href={`/qa-results/${run.id}`}
                      loadingDescription="QA 실행 상세를 불러오고 있습니다."
                    >
                      상세 보기
                    </LoadingLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function QaDecisionBadge({ decision }: { decision: QaFinalDecision }) {
  const styleMap: Record<QaFinalDecision, { className: string; icon: typeof CheckCircle2 }> = {
    CONDITIONAL_PASS: {
      className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200",
      icon: AlertTriangle,
    },
    FAIL: {
      className: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200",
      icon: XCircle,
    },
    NEEDS_SCOPE_DOCUMENT: {
      className: "border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
      icon: FileWarning,
    },
    PASS: {
      className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
      icon: CheckCircle2,
    },
  };

  const config = styleMap[decision];
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${config.className}`}>
      <Icon aria-hidden size={13} />
      <span>{qaFinalDecisionLabels[decision]}</span>
    </span>
  );
}

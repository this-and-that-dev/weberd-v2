"use client";

import Link from "next/link";
import { useState } from "react";
import {
  feedbackSeverityLabels,
  feedbackStatusLabels,
  feedbackTypeLabels,
  formatFeedbackDate,
} from "@/features/feedback/feedback-format";
import { FeedbackSeverityBadge } from "@/features/feedback/feedback-severity-icon";
import type { FeedbackListItemView } from "@/features/feedback/feedback-list-item";
import { FeedbackTypeBadge } from "@/features/feedback/feedback-type-icon";

type FeedbackListProps = {
  canViewQaResults?: boolean;
  items: FeedbackListItemView[];
  searchParams: {
    q?: string;
    severity?: string;
    status?: string;
    type?: string;
  };
};

export function FeedbackList({ canViewQaResults = false, items, searchParams }: FeedbackListProps) {
  const initialFilters = {
    q: searchParams.q ?? "",
    severity: searchParams.severity ?? "",
    status: searchParams.status ?? "NEW",
    type: searchParams.type ?? "",
  };
  const [feedbackItems, setFeedbackItems] = useState(items);
  const [filters, setFilters] = useState(initialFilters);
  const [currentListPath, setCurrentListPath] = useState(() => buildFeedbackListPath(initialFilters));
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function searchFeedback(nextFilters = filters) {
    setIsSearching(true);
    setErrorMessage("");

    const params = buildFeedbackSearchParams(nextFilters);

    try {
      const response = await fetch(`/api/feedback?${params.toString()}`, {
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("피드백을 검색하지 못했습니다.");
      }

      const payload = (await response.json()) as { items: FeedbackListItemView[] };
      const nextListPath = buildFeedbackListPath(nextFilters);
      setFeedbackItems(payload.items);
      setCurrentListPath(nextListPath);
      history.replaceState(null, "", nextListPath);
    } catch {
      setErrorMessage("검색 결과를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsSearching(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void searchFeedback();
  }

  function updateFilter(name: "severity" | "status" | "type", value: string) {
    const nextFilters = {
      ...filters,
      [name]: value,
    };

    setFilters(nextFilters);
    void searchFeedback(nextFilters);
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <h1 className="text-2xl font-bold">피드백 수집함</h1>
          <p className="mt-2 text-sm text-text-secondary">
            버그와 개선 요청을 제보받고, 접수부터 처리까지의 진행 상황을 관리하는 공간입니다.
          </p>
        </div>
        {canViewQaResults ? (
          <Link
            className="inline-flex h-9 items-center rounded-md border border-border-subtle bg-surface px-3 text-sm font-medium text-text-primary hover:bg-surface-muted"
            href="/qa-results"
          >
            QA 결과 조회
          </Link>
        ) : null}
      </header>

      <form className="grid gap-2 rounded-md border border-border-subtle bg-surface p-3 md:grid-cols-[minmax(0,1fr)_150px_150px_150px_auto]" onSubmit={handleSubmit}>
        <input
          className="h-10 rounded-md border border-border-subtle px-3 text-sm"
          name="q"
          onChange={(event) => setFilters((currentFilters) => ({ ...currentFilters, q: event.target.value }))}
          placeholder="제목, 내용, 위치 검색"
          value={filters.q}
        />
        <Select name="type" onChange={(event) => updateFilter("type", event.target.value)} value={filters.type}>
          <option value="">유형 전체</option>
          {Object.entries(feedbackTypeLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
        <Select name="severity" onChange={(event) => updateFilter("severity", event.target.value)} value={filters.severity}>
          <option value="">심각도 전체</option>
          {Object.entries(feedbackSeverityLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
        <Select name="status" onChange={(event) => updateFilter("status", event.target.value)} value={filters.status}>
          <option value="">상태 전체</option>
          {Object.entries(feedbackStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
        <button className="h-10 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSearching} type="submit">
          {isSearching ? "검색 중" : "검색"}
        </button>
      </form>
      {errorMessage ? <p className="text-sm text-red-600">{errorMessage}</p> : null}

      <div className="overflow-hidden rounded-md border border-border-subtle bg-surface">
        {feedbackItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-text-secondary">접수된 제보가 없습니다.</div>
        ) : (
          <>
            <div className="hidden border-b border-border-subtle bg-surface-muted/50 px-4 py-2 text-xs font-semibold text-text-muted lg:grid lg:grid-cols-[116px_minmax(220px,1fr)_92px_110px_72px_96px_150px]">
              <span>유형</span>
              <span>제목</span>
              <span>상태</span>
              <span>심각도</span>
              <span>첨부</span>
              <span>제보자</span>
              <span>수집일시</span>
            </div>
            <ul className="divide-y divide-border-subtle">
              {feedbackItems.map((item) => (
                <li key={item.id}>
                  <Link
                    className="grid gap-2 px-4 py-3 hover:bg-surface-muted lg:grid-cols-[116px_minmax(220px,1fr)_92px_110px_72px_96px_150px] lg:items-center"
                    href={buildFeedbackDetailHref(item.id, currentListPath)}
                  >
                    <div className="min-w-0">
                      <FeedbackTypeBadge type={item.type} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">{item.title}</p>
                      <p className="mt-1 truncate text-xs text-text-secondary">{item.locationDescription || item.currentUrl || item.routeLabel || "위치 정보 없음"}</p>
                    </div>
                    <span className="text-sm font-medium text-text-secondary">{feedbackStatusLabels[item.status]}</span>
                    <FeedbackSeverityBadge severity={item.severity} />
                    <MetaValue label="첨부 파일 수" value={`${item.attachments.length}개`} />
                    <MetaValue label="제보자" value={item.authorNameSnapshot} />
                    <MetaValue label="수집일시" value={formatFeedbackDate(item.createdAt)} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function buildFeedbackSearchParams(filters: FeedbackListProps["searchParams"]) {
  const params = new URLSearchParams();

  if (filters.q?.trim()) {
    params.set("q", filters.q.trim());
  }

  if (filters.type) {
    params.set("type", filters.type);
  }

  if (filters.severity) {
    params.set("severity", filters.severity);
  }

  if (filters.status) {
    params.set("status", filters.status);
  }

  return params;
}

function buildFeedbackListPath(filters: FeedbackListProps["searchParams"]) {
  const params = buildFeedbackSearchParams(filters);
  return params.size > 0 ? `/feedback?${params.toString()}` : "/feedback";
}

function buildFeedbackDetailHref(feedbackId: string, listPath: string) {
  const params = new URLSearchParams();
  params.set("from", listPath);
  return `/feedback/${encodeURIComponent(feedbackId)}?${params.toString()}`;
}

function MetaValue({ label, value }: { label: string; value: string }) {
  return (
    <span className="min-w-0 text-xs">
      <span className="sr-only">{label}</span>
      <span className="block truncate text-text-secondary">{value}</span>
    </span>
  );
}

function Select({
  children,
  name,
  onChange,
  value,
}: {
  children: React.ReactNode;
  name: string;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
  value: string;
}) {
  return (
    <select className="h-10 rounded-md border border-border-subtle bg-surface px-3 text-sm" name={name} onChange={onChange} value={value}>
      {children}
    </select>
  );
}

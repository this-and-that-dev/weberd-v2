"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, History } from "lucide-react";

import {
  ProjectChangeHistoryFilterForm,
  type ProjectChangeHistoryFilterOptions,
  type ProjectChangeHistoryFilters,
} from "@/features/projects/project-change-history-filter-form";
import { ProjectChangeHistoryListSkeleton } from "@/features/projects/project-change-history-list-skeleton";
import { buildChangeRows, getActionTypeLabel, getTargetTypeLabel } from "@/lib/change-history/format";
import { formatDateTime } from "@/lib/format/date";

export type ProjectChangeHistoryListItem = {
  id: string;
  actionType: string;
  actor: {
    email: string;
    name: string | null;
  } | null;
  after: unknown;
  before: unknown;
  createdAt: string;
  summary: string;
  targetName: string;
  targetType: string;
};

type ProjectChangeHistoryListProps = {
  filterOptions: ProjectChangeHistoryFilterOptions;
  filters: ProjectChangeHistoryFilters;
  initialItems: ProjectChangeHistoryListItem[];
  initialNextCursor: string | null;
  projectId: string;
};

type ProjectChangeHistoryResponse = {
  items: ProjectChangeHistoryListItem[];
  nextCursor: string | null;
};

const emptyFilters: ProjectChangeHistoryFilters = {
  actionType: "",
  actorId: "",
  from: "",
  targetType: "",
  to: "",
};

function normalizeFilters(filters: ProjectChangeHistoryFilters): ProjectChangeHistoryFilters {
  return {
    actionType: filters.actionType ?? "",
    actorId: filters.actorId ?? "",
    from: filters.from ?? "",
    targetType: filters.targetType ?? "",
    to: filters.to ?? "",
  };
}

function buildFilterSearchParams(filters: ProjectChangeHistoryFilters, cursor?: string) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      params.set(key, value);
    }
  }

  if (cursor) {
    params.set("cursor", cursor);
  }

  return params;
}

function parseFiltersFromSearch(search: string): ProjectChangeHistoryFilters {
  const params = new URLSearchParams(search);

  return {
    actionType: params.get("actionType") ?? "",
    actorId: params.get("actorId") ?? "",
    from: params.get("from") ?? "",
    targetType: params.get("targetType") ?? "",
    to: params.get("to") ?? "",
  };
}

export function ProjectChangeHistoryList({
  filterOptions,
  filters,
  initialItems,
  initialNextCursor,
  projectId,
}: ProjectChangeHistoryListProps) {
  const normalizedInitialFilters = normalizeFilters(filters);
  const [draftFilters, setDraftFilters] = useState<ProjectChangeHistoryFilters>(normalizedInitialFilters);
  const [appliedFilters, setAppliedFilters] = useState<ProjectChangeHistoryFilters>(normalizedInitialFilters);
  const [items, setItems] = useState(initialItems);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [isFiltering, setIsFiltering] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [failedAction, setFailedAction] = useState<"filter" | "loadMore" | null>(null);
  const activeFilterControllerRef = useRef<AbortController | null>(null);

  const fetchFilteredHistory = useCallback(
    async (nextFilters: ProjectChangeHistoryFilters, syncBrowserHistory: boolean) => {
      const normalized = normalizeFilters(nextFilters);
      const params = buildFilterSearchParams(normalized);

      if (syncBrowserHistory && typeof window !== "undefined") {
        const queryString = params.toString();
        const nextUrl = queryString
          ? `/projects/${projectId}/history?${queryString}`
          : `/projects/${projectId}/history`;
        const currentUrl = `${window.location.pathname}${window.location.search}`;

        if (currentUrl !== nextUrl) {
          // 전체 페이지 재요청(loading.tsx) 대신 URL만 동기화해 필터 영역이 스켈레톤으로 깜빡이지 않게 한다.
          window.history.pushState(null, "", nextUrl);
        }
      }

      // 이전 필터 조회가 진행 중이면 중단해 늦게 도착한 응답이 최신 결과를 덮어쓰지 않도록 막는다.
      activeFilterControllerRef.current?.abort();
      const controller = new AbortController();
      activeFilterControllerRef.current = controller;

      setIsFiltering(true);
      setIsLoadingMore(false);
      setErrorMessage("");
      setFailedAction(null);

      try {
        const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/history?${params.toString()}`, {
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("변경 이력을 불러오지 못했습니다.");
        }

        const payload = (await response.json()) as ProjectChangeHistoryResponse;

        if (activeFilterControllerRef.current !== controller) {
          return;
        }

        setAppliedFilters(normalized);
        setItems(payload.items);
        setNextCursor(payload.nextCursor);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setErrorMessage("변경 이력을 불러오지 못했습니다. 다시 시도해 주세요.");
        setFailedAction("filter");
      } finally {
        if (activeFilterControllerRef.current === controller) {
          activeFilterControllerRef.current = null;
          setIsFiltering(false);
        }
      }
    },
    [projectId],
  );

  useEffect(() => {
    function handlePopState() {
      const urlFilters = parseFiltersFromSearch(window.location.search);
      setDraftFilters(urlFilters);
      void fetchFilteredHistory(urlFilters, false);
    }

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      activeFilterControllerRef.current?.abort();
    };
  }, [fetchFilteredHistory]);

  function handleChangeFilter(field: keyof ProjectChangeHistoryFilters, value: string) {
    setDraftFilters((currentFilters) => ({
      ...currentFilters,
      [field]: value,
    }));
  }

  function handleSubmitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchFilteredHistory(draftFilters, true);
  }

  function handleResetFilters() {
    setDraftFilters(emptyFilters);
    void fetchFilteredHistory(emptyFilters, true);
  }

  async function loadMoreHistory() {
    if (!nextCursor || isLoadingMore || isFiltering) {
      return;
    }

    setIsLoadingMore(true);
    setErrorMessage("");
    setFailedAction(null);

    const params = buildFilterSearchParams(appliedFilters, nextCursor);

    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/history?${params.toString()}`, {
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("변경 이력을 불러오지 못했습니다.");
      }

      const payload = (await response.json()) as ProjectChangeHistoryResponse;
      setItems((currentItems) => [...currentItems, ...payload.items]);
      setNextCursor(payload.nextCursor);
    } catch {
      setErrorMessage("변경 이력을 불러오지 못했습니다. 다시 시도해 주세요.");
      setFailedAction("loadMore");
    } finally {
      setIsLoadingMore(false);
    }
  }

  function handleRetry() {
    if (failedAction === "loadMore") {
      void loadMoreHistory();
      return;
    }

    void fetchFilteredHistory(draftFilters, false);
  }

  return (
    <>
      <ProjectChangeHistoryFilterForm
        filters={draftFilters}
        isSubmitting={isFiltering}
        onChangeFilter={handleChangeFilter}
        onReset={handleResetFilters}
        onSubmit={handleSubmitFilters}
        options={filterOptions}
        projectId={projectId}
      />

      {isFiltering ? (
        <ProjectChangeHistoryListSkeleton />
      ) : (
        <section className="overflow-hidden rounded-md border border-border-subtle bg-surface">
          {items.length > 0 ? (
            <div className="divide-y divide-border-subtle">
              {items.map((log) => {
                const rows = buildChangeRows(log.before, log.after);
                const actorText = log.actor?.name || log.actor?.email || "알 수 없음";

                return (
                  <details className="group" key={log.id}>
                    <summary
                      aria-label={`${log.summary} 상세 보기`}
                      className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3 hover:bg-surface-muted"
                      role="button"
                      title={`${log.summary} 상세 보기`}
                    >
                      <span className="min-w-0">
                        <span className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold">{log.summary}</span>
                          <span className={`shrink-0 whitespace-nowrap rounded-sm px-1.5 py-0.5 text-[11px] ${actionBadgeClassName(log.actionType)}`}>
                            {getActionTypeLabel(log.actionType)}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs text-text-muted">
                          {actorText} · {formatDateTime(new Date(log.createdAt))} · {getTargetTypeLabel(log.targetType)} · {log.targetName}
                        </span>
                      </span>
                      <ChevronDown className="mt-1 text-text-muted transition group-open:rotate-180" size={16} aria-hidden />
                    </summary>
                    <div className="border-t border-border-subtle bg-surface-muted px-4 py-3">
                      {rows.length > 0 ? (
                        <div className="grid gap-2">
                          {rows.map((row) => (
                            <div className="min-w-0 rounded-sm bg-surface/70 px-2.5 py-2 text-sm" key={row.key}>
                              <p className="min-w-0 font-semibold leading-5 text-text-secondary [overflow-wrap:anywhere] [word-break:break-word]">
                                {row.label}
                              </p>
                              <div className="mt-1 min-w-0 space-y-1">
                                <div className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] gap-1.5 text-text-muted">
                                  <span className="whitespace-nowrap font-medium">이전</span>
                                  <span className="min-w-0 whitespace-normal leading-5 [overflow-wrap:anywhere] [word-break:break-word]">{row.before}</span>
                                </div>
                                <div className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] gap-1.5 text-text-primary">
                                  <span className="whitespace-nowrap font-medium text-text-secondary">변경</span>
                                  <span className="min-w-0 whitespace-normal leading-5 [overflow-wrap:anywhere] [word-break:break-word]">{row.after}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-text-muted">표시할 상세 변경값이 없습니다.</p>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-12">
              <p className="inline-flex items-center gap-2 text-sm font-semibold">
                <History size={16} aria-hidden />
                변경 이력이 없습니다.
              </p>
              <p className="mt-1 text-sm text-text-secondary">필터를 조정하거나 프로젝트 변경 후 다시 확인하세요.</p>
            </div>
          )}
        </section>
      )}

      {errorMessage ? (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-center text-sm font-semibold text-red-600" role="alert">
          <p>{errorMessage}</p>
          <button
            className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-text-primary hover:bg-surface-muted"
            onClick={handleRetry}
            type="button"
          >
            다시 시도
          </button>
        </div>
      ) : null}

      {!isFiltering && nextCursor ? (
        <div className="mt-4 flex justify-center">
          <button
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-4 text-sm font-semibold hover:bg-surface-muted disabled:cursor-wait disabled:opacity-60"
            disabled={isLoadingMore}
            onClick={loadMoreHistory}
            type="button"
          >
            <span>{isLoadingMore ? "불러오는 중" : "더보기"}</span>
            <ChevronDown size={16} aria-hidden />
          </button>
        </div>
      ) : null}
    </>
  );
}

function actionBadgeClassName(actionType: string) {
  if (actionType === "CREATE") {
    return "bg-green-50 text-green-700";
  }

  if (actionType === "DELETE") {
    return "bg-red-50 text-red-700";
  }

  return "bg-surface-muted text-text-secondary";
}

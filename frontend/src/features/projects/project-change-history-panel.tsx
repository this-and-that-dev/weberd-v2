"use client";

import { ChevronDown, History, X } from "lucide-react";
import Link from "next/link";

import { buildChangeRows, getActionTypeLabel, getTargetTypeLabel } from "@/lib/change-history/format";
import { formatCompactDateTime } from "@/lib/format/date";

export type ProjectChangeHistoryItem = {
  id: string;
  targetType: string;
  targetName: string;
  actionType: string;
  summary: string;
  before: unknown;
  after: unknown;
  createdAt: Date | string;
  actor: {
    name: string;
    email: string;
  } | null;
};

type ProjectChangeHistoryPanelProps = {
  items: ProjectChangeHistoryItem[];
  errorMessage?: string | null;
  isLoading?: boolean;
  onClose?: () => void;
  projectId: string;
  onNavigate?: () => void;
};

export function ProjectChangeHistoryPanel({
  errorMessage,
  isLoading = false,
  items,
  onClose,
  projectId,
  onNavigate,
}: ProjectChangeHistoryPanelProps) {
  // 전체 변경 이력 페이지와 표시 기준을 맞추기 위해 별도 동작 필터링 없이 최신 10건을 그대로 노출한다.
  const visibleItems = items.slice(0, 10);

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-14 z-40 bg-slate-950/10 backdrop-blur-[1px] motion-safe:animate-[weberd-history-backdrop_160ms_ease-out]"
      onClick={onClose}
      role="presentation"
    >
      <aside
        aria-label="최근 변경 이력"
        aria-modal="true"
        className="ml-auto flex h-full w-[32rem] max-w-[calc(100vw-1rem)] flex-col border-l border-border-subtle bg-surface text-sm shadow-xl motion-safe:animate-[weberd-history-panel_180ms_cubic-bezier(0.2,0.8,0.2,1)] [word-break:keep-all]"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="flex min-w-0 flex-col gap-3 border-b border-border-subtle px-4 py-3">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap font-semibold text-text-primary">
                <History size={16} aria-hidden />
                변경 이력
              </p>
              <p className="mt-1 truncate text-xs text-text-muted">최근 저장된 변경 10개를 확인합니다.</p>
            </div>
            <button
              aria-label="변경 이력 닫기"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
              onClick={onClose}
              title="닫기"
              type="button"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
          <Link
            className="inline-flex h-9 w-full items-center justify-center rounded-md border border-border-subtle bg-surface px-3 text-xs font-semibold text-text-primary transition hover:bg-surface-muted"
            href={`/projects/${projectId}/history`}
            onClick={onNavigate}
          >
            전체 이력 보기
          </Link>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {isLoading ? (
            <div className="rounded-md border border-dashed border-border px-3 py-6">
              <p className="whitespace-nowrap text-sm font-semibold">최근 변경 이력을 불러오는 중입니다.</p>
              <p className="mt-1 text-xs text-text-muted">저장된 변경 내역을 확인합니다.</p>
              <div className="mt-4 space-y-2">
                <span className="block h-2 w-2/3 animate-pulse rounded-full bg-surface-muted" />
                <span className="block h-2 w-full animate-pulse rounded-full bg-surface-muted" />
                <span className="block h-2 w-1/2 animate-pulse rounded-full bg-surface-muted" />
              </div>
            </div>
          ) : errorMessage ? (
            <div className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-3">
              <p className="whitespace-nowrap text-sm font-semibold text-[var(--danger-text)]">변경 이력을 불러오지 못했습니다.</p>
              <p className="mt-1 text-xs text-[var(--danger-text)]">{errorMessage}</p>
            </div>
          ) : visibleItems.length > 0 ? (
            <div className="overflow-hidden rounded-md border border-border-subtle">
              {visibleItems.map((item) => {
                const rows = buildChangeRows(item.before, item.after);
                const actorText = item.actor?.name || item.actor?.email || "알 수 없음";

                return (
                  <details className="group border-b border-border-subtle last:border-b-0" key={item.id}>
                    <summary
                      aria-label={`${item.summary} 상세 보기`}
                      className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-3 transition hover:bg-surface-muted"
                      role="button"
                      title={`${item.summary} 상세 보기`}
                    >
                      <span className="min-w-0">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="min-w-0 truncate whitespace-nowrap text-sm font-semibold">{item.summary}</span>
                          <span className="shrink-0 whitespace-nowrap rounded-sm bg-surface-muted px-1.5 py-0.5 text-[11px] text-text-secondary">
                            {getActionTypeLabel(item.actionType)}
                          </span>
                        </span>
                        <span className="mt-1.5 block truncate whitespace-nowrap text-xs text-text-muted">
                          {actorText} · {formatCompactDateTime(new Date(item.createdAt))} · {getTargetTypeLabel(item.targetType)} · {item.targetName}
                        </span>
                      </span>
                      <ChevronDown className="mt-1 text-text-muted transition group-open:rotate-180" size={14} aria-hidden />
                    </summary>
                    <div className="border-t border-border-subtle bg-surface-muted px-3 py-2.5">
                      {rows.length > 0 ? (
                        <div className="space-y-1.5">
                          {rows.map((row) => (
                            <div className="min-w-0 rounded-sm bg-surface/70 px-2.5 py-2 text-xs" key={row.key}>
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
                        <p className="text-xs text-text-muted">표시할 상세 변경값이 없습니다.</p>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-border px-3 py-6">
              <p className="whitespace-nowrap text-sm font-semibold">최근 변경 이력이 없습니다.</p>
              <p className="mt-1 text-xs text-text-muted">프로젝트 변경이 저장되면 이곳에 표시됩니다.</p>
            </div>
          )}
        </div>

      </aside>
    </div>
  );
}

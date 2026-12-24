import { History } from "lucide-react";

type ProjectChangeHistoryListSkeletonProps = {
  rowCount?: number;
};

// 초기 진입과 필터 재조회 모두 하단 목록 영역만 일관된 스켈레톤 UI로 표시하기 위해 공통 컴포넌트로 분리한다.
export function ProjectChangeHistoryListSkeleton({ rowCount = 4 }: ProjectChangeHistoryListSkeletonProps) {
  return (
    <section
      aria-busy="true"
      aria-label="변경 이력 목록 불러오는 중"
      aria-live="polite"
      className="overflow-hidden rounded-md border border-border-subtle bg-surface"
      role="status"
    >
      <div className="divide-y divide-border-subtle">
        {Array.from({ length: rowCount }).map((_, index) => (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3" key={index}>
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <div className="h-4 w-56 max-w-full animate-pulse rounded bg-surface-muted" />
                <div className="h-5 w-10 animate-pulse rounded-sm bg-surface-muted" />
              </div>
              <div className="mt-2 h-3 w-80 max-w-full animate-pulse rounded bg-surface-muted/80" />
            </div>
            <History className="mt-1 text-text-muted" size={16} aria-hidden />
          </div>
        ))}
      </div>
    </section>
  );
}

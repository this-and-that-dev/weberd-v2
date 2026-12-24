import { ChevronDown, CircleUserRound, FileCode2, FolderClosed, FolderPlus, FolderTree, History, House, MessageSquare, MoreHorizontal, Search, Table2 } from "lucide-react";
import Link from "next/link";

export default function ProjectDetailLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background pt-14 text-text-primary">
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 shrink-0 items-center gap-1 border-b border-border-subtle bg-surface px-2 sm:gap-4 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
          <Link
            aria-label="대시보드로"
            className="hidden size-9 shrink-0 items-center justify-center rounded-md border-0 text-text-secondary hover:bg-surface-muted lg:inline-flex"
            href="/"
          >
            <House size={18} aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <div className="grid h-12 w-full min-w-0 cursor-default list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-transparent bg-surface px-2 py-1 text-left sm:max-w-[27rem] sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-3">
                <div className="flex min-w-0 flex-col justify-center overflow-hidden">
                  <div className="h-4 w-44 rounded bg-surface-muted" />
                  <div className="mt-2 h-3 w-32 rounded bg-surface-muted" />
                </div>
                <div className="hidden h-5 w-24 rounded bg-surface-muted sm:block" />
                <ChevronDown size={16} aria-hidden className="shrink-0 text-text-secondary" />
              </div>
            </div>
          </div>
        </div>
        <div className="ml-auto inline-flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            aria-label="최근 변경 이력"
            className="inline-flex size-9 items-center justify-center rounded-md bg-surface text-text-secondary"
            disabled
            title="최근 변경 이력"
            type="button"
          >
            <History size={17} aria-hidden />
          </button>
          <button
            aria-label="피드백 보내기"
            className="inline-flex size-9 items-center justify-center rounded-md bg-surface text-text-secondary"
            disabled
            title="피드백 보내기"
            type="button"
          >
            <MessageSquare size={17} aria-hidden />
          </button>
          <button
            aria-label="내정보"
            className="inline-flex size-9 items-center justify-center rounded-md bg-surface text-text-secondary"
            disabled
            title="내정보"
            type="button"
          >
            <CircleUserRound size={17} aria-hidden />
          </button>
        </div>
      </header>
      <main className="min-h-0 overflow-auto p-2" style={{ height: "calc(100dvh - 3.5rem)" }}>
        <section
          className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface lg:grid lg:min-w-[1040px]"
          style={{ gridTemplateColumns: "minmax(220px, 260px) minmax(0, 1fr)" }}
        >
          <aside
            aria-label="업무 폴더 탐색 패널"
            className="relative min-h-0 min-w-0 flex-col border-border-subtle hidden lg:flex lg:max-h-none lg:border-r"
          >
            <button
              aria-label="업무 폴더 패널 접기"
              className="absolute right-[-4px] top-6 z-20 inline-flex h-12 w-6 items-center justify-center rounded-r-lg rounded-l-sm border border-l-0 border-border-subtle bg-surface/45 text-text-secondary shadow-[inset_0_1px_0_rgb(255_255_255_/_0.45),0_1px_2px_rgb(15_23_42_/_0.16)] backdrop-blur-sm before:text-[15px] before:font-black before:content-['‹']"
              disabled
              title="업무 폴더 패널 접기"
              type="button"
            />
            <div className="border-b border-border-subtle p-3">
              <div className="mr-6 grid min-w-0 flex-1 grid-cols-2 gap-2">
                <button
                  aria-label="새 업무 폴더"
                  className="inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-md bg-accent px-2 text-xs font-semibold text-white"
                  disabled
                  title="새 업무 폴더"
                  type="button"
                >
                  <FolderPlus size={14} aria-hidden />
                  업무
                </button>
                <button
                  aria-label="현재 업무 DDL 생성"
                  className="inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-surface px-2 text-xs font-semibold text-text-secondary"
                  disabled
                  title="현재 업무 DDL 생성"
                  type="button"
                >
                  <FileCode2 size={14} aria-hidden />
                  DDL
                </button>
              </div>
              <div className="mt-2 mr-6 flex h-8 w-auto min-w-0 items-center rounded-md border border-border-subtle bg-surface px-2 text-xs text-text-muted">
                <Search size={14} aria-hidden className="shrink-0" />
                <div className="ml-2 h-3 w-24 rounded bg-surface-muted" />
              </div>
            </div>
            <div className="divide-y divide-border-subtle pb-6">
              {Array.from({ length: 5 }).map((_, index) => (
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-3 py-3" key={`folder-${index}`}>
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <FolderClosed size={16} className="shrink-0 text-text-secondary" aria-hidden />
                      <div className={`h-4 rounded bg-surface-muted ${index % 2 === 0 ? "w-36" : "w-28"}`} />
                    </div>
                    <div className={`mt-2 h-3 rounded bg-surface-muted/80 ${index % 2 === 0 ? "w-48" : "w-40"}`} />
                    <div className={`mt-2 h-3 rounded bg-surface-muted/70 ${index % 2 === 0 ? "w-28" : "w-32"}`} />
                  </div>
                  <div className="flex items-start gap-1">
                    <div className="inline-flex size-8 items-center justify-center rounded-md bg-transparent text-text-secondary">
                      <Table2 size={15} aria-hidden />
                    </div>
                    <div className="size-8 rounded-md bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          </aside>
          <section className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <div className="overflow-x-auto border-b border-border-subtle bg-surface-muted px-2 py-2 lg:w-12 lg:border-b-0 lg:border-r lg:py-3">
              <div className="flex gap-2 lg:h-full lg:flex-col lg:items-center">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div className="h-8 w-8 shrink-0 rounded-md border border-border-subtle bg-surface" key={`mode-${index}`} />
                ))}
                <div className="h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full" />
                {Array.from({ length: 2 }).map((_, index) => (
                  <div className="h-8 w-8 shrink-0 rounded-md border border-border-subtle bg-surface" key={`history-${index}`} />
                ))}
                <div className="h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full" />
                {Array.from({ length: 3 }).map((_, index) => (
                  <div className="h-8 w-8 shrink-0 rounded-md border border-border-subtle bg-surface" key={`viewport-${index}`} />
                ))}
                <div className="h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full" />
                <div className="h-8 w-8 shrink-0 rounded-md border border-border-subtle bg-surface" />
                <div className="h-8 w-px shrink-0 bg-border-subtle lg:mt-auto lg:h-px lg:w-full" />
                <div
                  aria-label="테이블 표시 방식 준비 중"
                  className="h-8 w-8 shrink-0 rounded-md border border-accent bg-accent-muted"
                  role="status"
                />
              </div>
            </div>
            <div className="relative flex-1 bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px),linear-gradient(180deg,var(--canvas-grid)_1px,transparent_1px)] bg-[size:24px_24px]" />
          </section>
        </section>
      </main>
      <nav
        aria-label="모바일 작업 독"
        className="fixed inset-x-2 bottom-[max(0.25rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-4 rounded-lg border border-border-subtle bg-surface/95 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-xs font-semibold text-text-secondary shadow-lg backdrop-blur lg:hidden"
      >
        <Link
          aria-label="대시보드로"
          className="inline-flex h-12 flex-col items-center justify-center gap-0.5"
          href="/"
        >
          <House size={16} aria-hidden />
          홈
        </Link>
        <button
          aria-label="업무 선택 열기"
          className="inline-flex h-12 flex-col items-center justify-center gap-0.5"
          disabled
          type="button"
        >
          <FolderTree size={16} aria-hidden />
          업무
        </button>
        <button className="inline-flex h-12 flex-col items-center justify-center gap-0.5" disabled type="button">
          <FolderPlus size={16} aria-hidden />
          새 업무
        </button>
        <button className="inline-flex h-12 flex-col items-center justify-center gap-0.5" disabled type="button">
          <MoreHorizontal size={16} aria-hidden />
          더보기
        </button>
      </nav>
    </div>
  );
}

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { ProjectChangeHistoryListSkeleton } from "@/features/projects/project-change-history-list-skeleton";

export default function ProjectHistoryLoading() {
  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-background px-4 py-5">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-text-primary" href="#">
              <ArrowLeft size={14} aria-hidden />
              프로젝트로 돌아가기
            </Link>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-bold">프로젝트 변경 이력</h1>
              <div className="h-6 w-24 rounded-sm bg-surface-muted" />
              <div className="h-6 w-14 rounded-sm bg-surface-muted" />
            </div>
            <div className="mt-2 h-4 w-72 max-w-full rounded bg-surface-muted" />
          </div>
        </div>

        {/* 초기 로딩에서도 필터 조건에는 스켈레톤 UI를 넣지 않고 기본 입력 틀과 버튼만 노출한다. */}
        <section
          aria-label="변경 이력 필터"
          className="mb-4 grid gap-3 rounded-md border border-border-subtle bg-surface p-3 md:grid-cols-[repeat(5,minmax(0,1fr))_auto]"
        >
          {["대상 종류", "동작 종류", "수행자"].map((label) => (
            <label className="block" key={label}>
              <span className="text-xs font-semibold text-text-secondary">{label}</span>
              <select
                className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-2 text-sm text-text-secondary outline-none disabled:cursor-default disabled:opacity-80"
                defaultValue=""
                disabled
              >
                <option value="">전체</option>
              </select>
            </label>
          ))}
          {["시작일", "종료일"].map((label) => (
            <label className="block" key={label}>
              <span className="text-xs font-semibold text-text-secondary">{label}</span>
              <input
                className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-2 text-sm text-text-secondary outline-none disabled:cursor-default disabled:opacity-80"
                disabled
                type="date"
              />
            </label>
          ))}
          <div className="flex items-end gap-2">
            <button
              className="h-9 rounded-md bg-accent px-3 text-sm font-semibold text-white disabled:cursor-default disabled:opacity-70"
              disabled
              type="button"
            >
              적용
            </button>
            <button
              className="inline-flex h-9 items-center rounded-md border border-border-subtle px-3 text-sm font-semibold text-text-primary disabled:cursor-default disabled:opacity-70"
              disabled
              type="button"
            >
              초기화
            </button>
          </div>
        </section>

        <ProjectChangeHistoryListSkeleton />
      </div>
    </main>
  );
}

import { ArrowLeft, Database, FolderPlus, Info, UserPlus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export default function ProjectEditLoading() {
  return (
    <main className="flex flex-1 justify-center p-4">
      <section className="w-full max-w-5xl overflow-hidden rounded-lg border border-border-subtle bg-surface">
        <div className="border-b border-border-subtle px-5 py-4">
          <Link
            className="mb-4 inline-flex h-8 items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary"
            href="/"
          >
            <ArrowLeft size={14} aria-hidden />
            대시보드로 돌아가기
          </Link>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold">프로젝트 수정</h1>
              <div className="mt-3 h-4 w-[min(32rem,100%)] rounded bg-surface-muted" />
              <div className="mt-2 h-4 w-72 rounded bg-surface-muted" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5 lg:rounded-md lg:border lg:border-border-subtle lg:p-4">
            <div className="space-y-2">
              <div className="h-4 w-24 rounded bg-surface-muted" />
              <div className="h-10 rounded-md bg-surface-muted" />
            </div>
            <ProjectEditLoadingHint className="lg:hidden" icon={<Database size={16} aria-hidden />} />
            <div className="space-y-2">
              <div className="h-4 w-20 rounded bg-surface-muted" />
              <div className="h-24 rounded-md bg-surface-muted" />
            </div>
            <ProjectEditLoadingHint className="lg:hidden" icon={<FolderPlus size={16} aria-hidden />} />
            <div className="space-y-3">
              <div className="h-4 w-28 rounded bg-surface-muted" />
              <div className="h-10 rounded-md bg-surface-muted" />
              <div className="h-20 rounded-md bg-surface-muted/80" />
            </div>
            <ProjectEditLoadingHint className="lg:hidden" icon={<UserPlus size={16} aria-hidden />} />
            <ProjectEditLoadingHint className="lg:hidden" icon={<Info size={16} aria-hidden />} />
            <div className="h-9 w-28 rounded-md bg-accent/20" />
          </div>

          <aside className="hidden space-y-3 rounded-md border border-border-subtle p-4 lg:block">
            <div className="h-4 w-12 rounded bg-surface-muted" />
            <ProjectEditLoadingHint icon={<Database size={16} aria-hidden />} />
            <ProjectEditLoadingHint icon={<FolderPlus size={16} aria-hidden />} />
            <ProjectEditLoadingHint icon={<UserPlus size={16} aria-hidden />} />
          </aside>
        </div>
      </section>
    </main>
  );
}

function ProjectEditLoadingHint({ className = "", icon }: { className?: string; icon: ReactNode }) {
  return (
    <div className={`rounded-md bg-surface-muted/60 px-2.5 py-2 ${className}`}>
      <div className="flex items-center gap-2">
        {icon}
        <div className="h-3 w-24 rounded bg-surface" />
      </div>
      <div className="mt-2 h-2.5 w-full rounded bg-surface" />
      <div className="mt-1.5 h-2.5 w-4/5 rounded bg-surface" />
    </div>
  );
}

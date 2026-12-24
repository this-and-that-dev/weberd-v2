import { Table2 } from "lucide-react";

export function CanvasSkeleton() {
  return (
    <div
      aria-hidden
      className="relative min-h-[560px] overflow-hidden p-8"
    >
      <div className="absolute left-[12%] top-[16%] h-40 w-72 rounded-md border border-border-subtle bg-surface/80 shadow-sm">
        <div className="border-b border-border-subtle bg-surface-muted/80 px-4 py-3">
          <div className="h-4 w-24 rounded bg-surface-muted" />
          <div className="mt-2 h-3 w-36 rounded bg-surface-muted/80" />
        </div>
        <div className="space-y-2 p-4">
          <div className="h-3 w-full rounded bg-surface-muted/80" />
          <div className="h-3 w-5/6 rounded bg-surface-muted/70" />
          <div className="h-3 w-4/6 rounded bg-surface-muted/60" />
        </div>
      </div>
      <div className="absolute right-[14%] top-[26%] h-36 w-64 rounded-md border border-border-subtle bg-surface/70 shadow-sm">
        <div className="border-b border-border-subtle bg-surface-muted/70 px-4 py-3">
          <div className="h-4 w-28 rounded bg-surface-muted" />
          <div className="mt-2 h-3 w-32 rounded bg-surface-muted/80" />
        </div>
        <div className="space-y-2 p-4">
          <div className="h-3 w-11/12 rounded bg-surface-muted/70" />
          <div className="h-3 w-3/5 rounded bg-surface-muted/60" />
        </div>
      </div>
      <div className="absolute bottom-[20%] left-[30%] h-32 w-60 rounded-md border border-border-subtle bg-surface/60 shadow-sm">
        <div className="border-b border-border-subtle bg-surface-muted/60 px-4 py-3">
          <div className="h-4 w-20 rounded bg-surface-muted" />
        </div>
        <div className="space-y-2 p-4">
          <div className="h-3 w-full rounded bg-surface-muted/60" />
          <div className="h-3 w-2/3 rounded bg-surface-muted/50" />
        </div>
      </div>
      <svg className="absolute inset-0 size-full text-border-subtle" role="presentation">
        <line x1="34%" x2="61%" y1="28%" y2="36%" stroke="currentColor" strokeWidth="2" strokeDasharray="8 8" />
        <line x1="41%" x2="50%" y1="51%" y2="66%" stroke="currentColor" strokeWidth="2" strokeDasharray="8 8" />
      </svg>
    </div>
  );
}

export function CanvasLoadingOverlay({ label = "업무 ERD를 불러오는 중입니다." }: { label?: string }) {
  return (
    <div
      aria-live="polite"
      className="absolute inset-0 z-30 flex items-center justify-center bg-surface/65 backdrop-blur-[1px]"
      role="status"
    >
      <style>
        {`
          @keyframes weberd-canvas-loading-progress {
            0% { transform: translate3d(-140%, 0, 0); }
            100% { transform: translate3d(240%, 0, 0); }
          }
        `}
      </style>
      <div className="w-64 overflow-hidden rounded-md border border-border-subtle bg-surface shadow-sm">
        <div className="px-4 py-3">
          <p className="text-sm font-semibold text-text-primary">{label}</p>
          <p className="mt-1 text-xs text-text-muted">캔버스 위치와 테이블 정보를 준비합니다.</p>
        </div>
        <div className="relative h-1.5 overflow-hidden bg-surface-muted">
          <div
            className="absolute inset-y-0 left-0 w-[56%] origin-left rounded-full"
            style={{
              animation: "weberd-canvas-loading-progress 1.8s linear infinite",
              background: "linear-gradient(90deg, transparent 0%, var(--accent) 22%, var(--accent) 78%, transparent 100%)",
              transform: "translate3d(-140%, 0, 0)",
              willChange: "transform",
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function TableManagementLayerSkeleton() {
  return (
    <div
      aria-live="polite"
      className="fixed inset-0 z-50"
      role="status"
    >
      <div aria-hidden className="absolute inset-0 cursor-default bg-slate-950/10" />
      <aside className="absolute left-1/2 top-1/2 flex h-[min(820px,calc(100vh-32px))] w-[min(1040px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Table2 size={16} className="text-text-muted" aria-hidden />
              <div className="h-4 w-40 rounded bg-surface-muted" />
            </div>
            <div className="mt-2 h-3 w-56 rounded bg-surface-muted" />
          </div>
          <div className="h-8 w-8 rounded-md bg-surface-muted" />
        </div>
        <div className="grid gap-4 px-5 py-5 md:grid-cols-[12rem_minmax(0,1fr)]">
          <div className="space-y-2">
            <div className="h-9 rounded-md bg-surface-muted" />
            <div className="h-9 rounded-md bg-surface-muted/70" />
            <div className="h-9 rounded-md bg-surface-muted/70" />
          </div>
          <div className="space-y-3">
            <div className="h-10 rounded-md bg-surface-muted" />
            <div className="h-10 rounded-md bg-surface-muted/70" />
            <div className="h-28 rounded-md bg-surface-muted/70" />
            <div className="ml-auto h-9 w-24 rounded-md bg-surface-muted" />
          </div>
        </div>
      </aside>
    </div>
  );
}

"use client";

import { AlertTriangle, CheckCircle2, Info, LoaderCircle, RotateCcw, Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLoadingOverlay } from "@/components/ui/loading-overlay-provider";
import { useToast } from "@/components/ui/toast-provider";

const actionDurationMs = 2400;
const fastOverlayDurationMs = 120;
const slowOverlayDurationMs = 900;

export function CommonFeedbackSample() {
  const { runWithLoading } = useLoadingOverlay();
  const { showToast } = useToast();
  const [backgroundClickCount, setBackgroundClickCount] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const completeTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (completeTimeoutRef.current !== null) {
        window.clearTimeout(completeTimeoutRef.current);
      }
    };
  }, []);

  function startSampleAction() {
    if (isRunning) {
      return;
    }

    setIsRunning(true);

    completeTimeoutRef.current = window.setTimeout(() => {
      showToast("샘플 저장이 완료되었습니다.", { variant: "success" });
      setIsRunning(false);
    }, actionDurationMs);
  }

  async function wait(durationMs: number) {
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, durationMs);
    });
  }

  async function runFastOverlaySample() {
    await runWithLoading(
      () => wait(fastOverlayDurationMs),
      {
        message: "화면을 불러오는 중",
        description: "200ms 안에 끝나는 빠른 작업입니다.",
      },
    );
    showToast("빠른 작업은 오버레이 없이 완료되었습니다.", { variant: "success" });
  }

  async function runSlowOverlaySample() {
    await runWithLoading(
      () => wait(slowOverlayDurationMs),
      {
        message: "화면을 불러오는 중",
        description: "200ms를 초과해 로딩 오버레이가 표시됩니다.",
      },
    );
    showToast("느린 작업이 완료되었습니다.", { variant: "success" });
  }

  async function runFailingOverlaySample() {
    try {
      await runWithLoading(
        async () => {
          await wait(slowOverlayDurationMs);
          throw new Error("sample failure");
        },
        {
          message: "팝업을 준비하는 중",
          description: "실패 시 오버레이가 사라지고 toast가 표시됩니다.",
        },
      );
    } catch {
      showToast("팝업 준비에 실패했습니다.", { variant: "error" });
    }
  }

  return (
    <main className="min-h-screen bg-background px-6 py-8 text-text-primary">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <header className="border-b border-border-subtle pb-4">
          <p className="text-sm font-semibold text-accent">Sample</p>
          <h1 className="mt-1 text-2xl font-bold">공통 피드백</h1>
        </header>

        <section className="grid gap-3 md:grid-cols-3">
          <ToastButton
            icon={<AlertTriangle size={16} aria-hidden />}
            label="오류"
            onClick={() => showToast("저장에 실패했습니다. 네트워크 상태를 확인하세요.", { variant: "error" })}
          />
          <ToastButton
            icon={<Info size={16} aria-hidden />}
            label="안내"
            onClick={() => showToast("변경사항을 검토한 뒤 저장할 수 있습니다.", { variant: "info" })}
          />
          <ToastButton
            icon={<CheckCircle2 size={16} aria-hidden />}
            label="완료"
            onClick={() => showToast("명시적 완료 작업이 처리되었습니다.", { variant: "success" })}
          />
        </section>

        <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-md border border-border-subtle bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">액션 처리</h2>
                <p className="mt-1 text-xs text-text-secondary">{isRunning ? "처리 중" : "대기 중"}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-border-subtle px-3 text-sm font-semibold text-text-primary hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                  disabled={isRunning}
                  type="button"
                >
                  동기화
                </button>
                <button
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-35"
                  disabled={isRunning}
                  onClick={startSampleAction}
                  type="button"
                >
                  {isRunning ? <LoaderCircle className="animate-spin" size={16} aria-hidden /> : <Save size={16} aria-hidden />}
                  저장
                </button>
              </div>
            </div>

            <div aria-busy={isRunning} className="mt-4 grid gap-2 rounded-md border border-border-subtle bg-surface-muted p-3">
              <SampleRow label="저장 요청" active={isRunning} />
              <SampleRow label="관련 액션 잠금" active={isRunning} />
              <SampleRow label="처리 대상 영역" active={isRunning} />
            </div>
          </div>

          <div className="rounded-md border border-border-subtle bg-surface p-4">
            <h2 className="text-sm font-semibold">반복 호출</h2>
            <button
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-md border border-border-subtle px-3 text-sm font-semibold text-text-primary hover:bg-surface-muted"
              onClick={() => showToast("같은 오류가 다시 발생했습니다.", { variant: "error" })}
              type="button"
            >
              <RotateCcw size={16} aria-hidden />
              같은 오류
            </button>
          </div>
        </section>

        <section className="rounded-md border border-border-subtle bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">로딩 오버레이</h2>
              <p className="mt-1 text-xs text-text-secondary">
                빠른 작업, 느린 작업, 실패 작업의 표시 기준을 확인합니다.
              </p>
            </div>
            <button
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border-subtle px-3 text-sm font-semibold text-text-primary hover:bg-surface-muted"
              onClick={() => setBackgroundClickCount((count) => count + 1)}
              type="button"
            >
              배경 클릭 {backgroundClickCount}
            </button>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-3">
            <button
              className="inline-flex h-10 items-center justify-center rounded-md border border-border-subtle px-3 text-sm font-semibold hover:bg-surface-muted"
              onClick={() => void runFastOverlaySample()}
              type="button"
            >
              빠른 작업
            </button>
            <button
              className="inline-flex h-10 items-center justify-center rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700"
              onClick={() => void runSlowOverlaySample()}
              type="button"
            >
              느린 작업
            </button>
            <button
              className="inline-flex h-10 items-center justify-center rounded-md border border-red-200 px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
              onClick={() => void runFailingOverlaySample()}
              type="button"
            >
              실패 작업
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

function ToastButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-sm font-semibold text-text-primary hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}

function SampleRow({ active, label }: { active: boolean; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className={active ? "font-medium text-text-primary" : "text-text-secondary"}>{label}</span>
      <span className={active ? "text-accent" : "text-text-muted"}>{active ? "진행" : "대기"}</span>
    </div>
  );
}

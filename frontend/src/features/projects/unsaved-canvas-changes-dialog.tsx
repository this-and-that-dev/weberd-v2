"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useEffect } from "react";

type UnsavedCanvasChangesDialogProps = {
  isOpen: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onDiscardAndMove: () => void;
  onSaveAndMove: () => void;
};

/**
 * 미저장 캔버스 레이아웃 변경사항이 있을 때 업무 폴더 전환 또는 프로젝트 이동 전 표시하는 확인 모달.
 * 실수로 배치·크기·관계선 조정이 유실되는 것을 방지하고 저장 후 이동 또는 폐기 후 이동을 명확히 선택하게 한다.
 */
export function UnsavedCanvasChangesDialog({
  isOpen,
  isSaving,
  onCancel,
  onDiscardAndMove,
  onSaveAndMove,
}: UnsavedCanvasChangesDialogProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSaving) {
        event.preventDefault();
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSaving, onCancel]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      aria-labelledby="unsaved-canvas-changes-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md rounded-md border border-border-subtle bg-surface p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-amber-50 text-amber-600">
            <AlertTriangle size={18} aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-text-primary" id="unsaved-canvas-changes-title">
              저장하지 않은 변경사항이 있습니다.
            </h2>
            <p className="mt-1.5 text-sm leading-5 text-text-secondary">
              현재 캔버스에서 조정한 테이블 위치, 크기 또는 관계선 경로가 아직 저장되지 않았습니다. 이동하기 전에 저장할까요?
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            className="inline-flex h-9 items-center justify-center rounded-md border border-border-subtle bg-surface px-3 text-sm font-medium text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isSaving}
            type="button"
            onClick={onCancel}
          >
            취소
          </button>
          <button
            className="inline-flex h-9 items-center justify-center rounded-md border border-red-200 bg-surface px-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isSaving}
            type="button"
            onClick={onDiscardAndMove}
          >
            저장하지 않고 이동
          </button>
          <button
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
            disabled={isSaving}
            type="button"
            onClick={onSaveAndMove}
          >
            {isSaving ? <Loader2 size={14} aria-hidden className="animate-spin" /> : null}
            {isSaving ? "저장 중..." : "저장 후 이동"}
          </button>
        </div>
      </div>
    </div>
  );
}

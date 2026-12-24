"use client";

import { Loader2, Save } from "lucide-react";

type CanvasSaveButtonProps = {
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
};

/**
 * 전역 프로젝트 헤더 우측에 표시되는 캔버스 레이아웃 수동 저장 버튼.
 * 미저장 변경사항이 있을 때만 강조 스타일로 활성화해 사용자가 저장 필요 여부를 즉시 인지할 수 있게 한다.
 */
export function CanvasSaveButton({
  hasUnsavedChanges,
  isSaving,
  onSave,
}: CanvasSaveButtonProps) {
  const isDisabled = !hasUnsavedChanges || isSaving;
  const tooltipText = isSaving
    ? "변경사항을 저장하는 중입니다."
    : hasUnsavedChanges
      ? "변경사항 저장 (Ctrl+S / ⌘S)"
      : "저장할 캔버스 변경사항이 없습니다.";

  return (
    <button
      aria-label={isSaving ? "변경사항 저장 중" : hasUnsavedChanges ? "변경사항 저장" : "저장됨"}
      className={`relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        isSaving
          ? "cursor-wait border border-border-subtle bg-surface-muted text-text-secondary"
          : hasUnsavedChanges
            ? "bg-accent text-white shadow-xs hover:bg-blue-700"
            : "cursor-not-allowed border border-border-subtle bg-surface text-text-muted opacity-70"
      }`}
      disabled={isDisabled}
      title={tooltipText}
      type="button"
      onClick={onSave}
    >
      {isSaving ? (
        <Loader2 size={14} aria-hidden className="animate-spin" />
      ) : (
        <Save size={14} aria-hidden />
      )}
      <span>{isSaving ? "저장 중" : "저장"}</span>
      {hasUnsavedChanges && !isSaving ? (
        <span
          aria-hidden
          className="size-1.5 rounded-full bg-amber-300"
        />
      ) : null}
    </button>
  );
}

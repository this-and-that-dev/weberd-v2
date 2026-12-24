"use client";

import { AlertTriangle, Bug, ChevronDown, ImagePlus, Lightbulb, Loader2, MessageSquare, Send, Trash2, X, type LucideIcon } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast-provider";
import { feedbackSeverityLabels } from "@/features/feedback/feedback-format";
import {
  getFeedbackContextFromUrl,
  getFeedbackDefaultLocation,
  getFeedbackRouteLabel,
  validateFeedbackAttachmentFiles,
} from "@/features/feedback/feedback-policy.mjs";
import { FeedbackSeverityIcon } from "@/features/feedback/feedback-severity-icon";

type FeedbackPanelProps = {
  context?: {
    diagramId?: string | null;
    folderId?: string | null;
    projectId?: string | null;
    tableId?: string | null;
  };
  isOpen: boolean;
  onClose: () => void;
};

const typeOptions = [
  { icon: Bug, label: "버그", value: "BUG" },
  { icon: Lightbulb, label: "개선 요청", value: "FEATURE_REQUEST" },
  { icon: MessageSquare, label: "기타", value: "OTHER" },
] satisfies {
  icon: LucideIcon;
  label: string;
  value: string;
}[];

const severityOptions = [
  { label: feedbackSeverityLabels.LOW, value: "LOW" },
  { label: feedbackSeverityLabels.MEDIUM, value: "MEDIUM" },
  { label: feedbackSeverityLabels.HIGH, value: "HIGH" },
  { label: feedbackSeverityLabels.URGENT, value: "URGENT" },
] as const;

export function FeedbackPanel({ context, isOpen, onClose }: FeedbackPanelProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [type, setType] = useState("BUG");
  const [isTypeMenuOpen, setIsTypeMenuOpen] = useState(false);
  const [severity, setSeverity] = useState("MEDIUM");
  const [isSeverityMenuOpen, setIsSeverityMenuOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedAttachmentFiles, setSelectedAttachmentFiles] = useState<File[]>([]);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typeMenuRef = useRef<HTMLDivElement>(null);
  const severityMenuRef = useRef<HTMLDivElement>(null);

  const routeLabel = useMemo(() => getFeedbackRouteLabel(pathname), [pathname]);
  const defaultFeedbackLocation = useMemo(() => getFeedbackDefaultLocation(pathname), [pathname]);
  const urlContext = useMemo(() => getFeedbackContextFromUrl(pathname, searchParams.toString()), [pathname, searchParams]);
  const feedbackContext = {
    diagramId: context?.diagramId ?? urlContext.diagramId,
    folderId: context?.folderId ?? urlContext.folderId,
    projectId: context?.projectId ?? urlContext.projectId,
    tableId: context?.tableId ?? urlContext.tableId,
  };
  const selectedTypeOption = typeOptions.find((option) => option.value === type) ?? typeOptions[0];
  const SelectedTypeIcon = selectedTypeOption.icon;
  const selectedSeverityOption = severityOptions.find((option) => option.value === severity) ?? severityOptions[1];
  const SelectedSeverityIcon = FeedbackSeverityIcon;
  const selectedFiles = selectedAttachmentFiles.map((file) => ({
    name: file.name,
    size: file.size,
    type: file.type,
  }));

  useEffect(() => {
    if (!isTypeMenuOpen && !isSeverityMenuOpen) {
      return;
    }

    function handleOutsideDropdownClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      if (typeMenuRef.current?.contains(target) || severityMenuRef.current?.contains(target)) {
        return;
      }

      setIsTypeMenuOpen(false);
      setIsSeverityMenuOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideDropdownClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideDropdownClick);
    };
  }, [isSeverityMenuOpen, isTypeMenuOpen]);

  if (!isOpen) {
    return null;
  }

  function closePanel() {
    setFileError(null);
    setSelectedAttachmentFiles([]);
    setIsTypeMenuOpen(false);
    setIsSeverityMenuOpen(false);
    setType("BUG");
    setSeverity("MEDIUM");
    formRef.current?.reset();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onClose();
  }

  function handleAttachmentChange(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    const validation = validateFeedbackAttachmentFiles(files.map(toAttachmentFileLike));

    setSelectedAttachmentFiles(files);
    setFileError(validation.ok ? null : (validation.errors[0] ?? "첨부파일을 확인하세요."));
  }

  function removeSelectedAttachment(index: number) {
    setSelectedAttachmentFiles((files) => {
      const nextFiles = files.filter((_, fileIndex) => fileIndex !== index);
      const validation = validateFeedbackAttachmentFiles(nextFiles.map(toAttachmentFileLike));
      setFileError(validation.ok ? null : (validation.errors[0] ?? "첨부파일을 확인하세요."));
      return nextFiles;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    formData.delete("attachments");
    for (const file of selectedAttachmentFiles) {
      formData.append("attachments", file, file.name);
    }

    const files = selectedAttachmentFiles.map(toAttachmentFileLike);
    const validation = validateFeedbackAttachmentFiles(files);

    if (!validation.ok) {
      setFileError(validation.errors[0] ?? "첨부파일을 확인하세요.");
      return;
    }

    setFileError(null);
    formData.set("currentUrl", window.location.href);
    formData.set("pageTitle", document.title);
    formData.set("routeLabel", routeLabel);
    formData.set("userAgent", navigator.userAgent);

    startTransition(async () => {
      try {
        const response = await fetch("/api/feedback", {
          body: formData,
          method: "POST",
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { message?: string } | null;
          throw new Error(payload?.message ?? "제보 등록에 실패했습니다.");
        }

        showToast("제보가 접수되었습니다.", { variant: "success" });
        closePanel();
      } catch (error) {
        showToast(error instanceof Error ? error.message : "제보 등록에 실패했습니다.", { variant: "error" });
      }
    });
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-14 z-40 bg-slate-950/10 backdrop-blur-[1px] motion-safe:animate-[weberd-history-backdrop_160ms_ease-out]"
      role="presentation"
    >
      <aside
        aria-label="피드백 보내기"
        aria-modal="true"
        className="ml-auto flex h-full w-[32rem] max-w-[calc(100vw-1rem)] flex-col border-l border-border-subtle bg-surface text-sm shadow-xl motion-safe:animate-[weberd-history-panel_180ms_cubic-bezier(0.2,0.8,0.2,1)] [word-break:keep-all]"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="flex min-w-0 items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="inline-flex min-w-0 items-center gap-2 truncate text-lg font-bold text-text-primary">
              <MessageSquare size={16} aria-hidden />
              <span className="truncate">피드백 보내기</span>
            </h2>
          </div>
          <button
            aria-label="닫기"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
            onClick={closePanel}
            title="닫기"
            type="button"
          >
            <X size={16} aria-hidden />
          </button>
        </div>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit} ref={formRef}>
          <input name="currentUrl" type="hidden" />
          <input name="pageTitle" type="hidden" />
          <input name="routeLabel" type="hidden" />
          <input name="userAgent" type="hidden" />
          <input name="projectId" type="hidden" value={feedbackContext.projectId ?? ""} />
          <input name="folderId" type="hidden" value={feedbackContext.folderId ?? ""} />
          <input name="diagramId" type="hidden" value={feedbackContext.diagramId ?? ""} />
          <input name="tableId" type="hidden" value={feedbackContext.tableId ?? ""} />

          <div className="min-h-0 flex-1 space-y-4 overflow-auto px-4 py-4">
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="flex items-start gap-2 font-semibold">
                <AlertTriangle className="mt-0.5 shrink-0" size={14} aria-hidden />
                알파 버전 안내
              </p>
              <p className="mt-1 leading-5">
                <span className="block">로그인 사용자가 제보 목록과 상세를 볼 수 있습니다.</span>
                <span className="block">민감한 화면 캡처나 개인정보는 첨부하지 마세요.</span>
              </p>
            </div>

            <div>
              <span className="mb-1 block text-sm font-semibold text-text-primary">분류</span>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-xs font-semibold text-text-secondary">유형</span>
                  <input name="type" type="hidden" value={type} />
                  <div className="relative" ref={typeMenuRef}>
                    <button
                      aria-expanded={isTypeMenuOpen}
                      aria-haspopup="listbox"
                      className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-border-subtle bg-surface px-3 text-sm text-text-primary"
                      onClick={() => setIsTypeMenuOpen((open) => !open)}
                      type="button"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <SelectedTypeIcon size={15} aria-hidden />
                        <span className="truncate">{selectedTypeOption.label}</span>
                      </span>
                      <ChevronDown className="shrink-0 text-text-muted" size={15} aria-hidden />
                    </button>

                    {isTypeMenuOpen ? (
                      <div
                        className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-border-subtle bg-surface shadow-lg"
                        role="listbox"
                      >
                        {typeOptions.map((option) => {
                          const Icon = option.icon;
                          const selected = type === option.value;
                          return (
                            <button
                              aria-selected={selected}
                              className={`flex h-10 w-full items-center gap-2 px-3 text-left text-sm ${
                                selected ? "bg-[var(--accent-muted)] text-accent" : "text-text-secondary hover:bg-surface-muted"
                              }`}
                              key={option.value}
                              onClick={() => {
                                setType(option.value);
                                setIsTypeMenuOpen(false);
                              }}
                              role="option"
                              type="button"
                            >
                              <Icon size={15} aria-hidden />
                              <span>{option.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-xs font-semibold text-text-secondary">심각도</span>
                  <input name="severity" type="hidden" value={severity} />
                  <div className="relative" ref={severityMenuRef}>
                    <button
                      aria-expanded={isSeverityMenuOpen}
                      aria-haspopup="listbox"
                      className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-border-subtle bg-surface px-3 text-sm text-text-primary"
                      onClick={() => setIsSeverityMenuOpen((open) => !open)}
                      type="button"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <SelectedSeverityIcon severity={selectedSeverityOption.value} size={15} />
                        <span className="truncate">{selectedSeverityOption.label}</span>
                      </span>
                      <ChevronDown className="shrink-0 text-text-muted" size={15} aria-hidden />
                    </button>

                    {isSeverityMenuOpen ? (
                      <div
                        className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-border-subtle bg-surface shadow-lg"
                        role="listbox"
                      >
                        {severityOptions.map((option) => {
                          const selected = severity === option.value;
                          return (
                            <button
                              aria-selected={selected}
                              className={`flex h-10 w-full items-center gap-2 px-3 text-left text-sm ${
                                selected ? "bg-[var(--accent-muted)] text-accent" : "text-text-secondary hover:bg-surface-muted"
                              }`}
                              key={option.value}
                              onClick={() => {
                                setSeverity(option.value);
                                setIsSeverityMenuOpen(false);
                              }}
                              role="option"
                              type="button"
                            >
                              <FeedbackSeverityIcon severity={option.value} size={15} />
                              <span>{option.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <Field label="오류/요청 위치">
              <input
                className="h-10 w-full rounded-md border border-border-subtle px-3 text-sm"
                defaultValue={defaultFeedbackLocation ?? ""}
                maxLength={1000}
                name="locationDescription"
                placeholder="예: 오른쪽 테이블 상세 패널에서 저장 버튼을 눌렀을 때"
              />
            </Field>

            <Field label="제목">
              <input
                className="h-10 w-full rounded-md border border-border-subtle px-3 text-sm"
                maxLength={120}
                name="title"
                placeholder="예: 컬럼 타입 변경 시 저장 실패가 발생합니다"
                required
              />
            </Field>

            <Field label="내용">
              <textarea
                className="min-h-28 w-full rounded-md border border-border-subtle p-3 text-sm"
                maxLength={5000}
                name="description"
                placeholder="예: 프로젝트를 열고 users 테이블의 email 컬럼 타입을 변경한 뒤 저장 버튼을 눌렀더니 저장 실패 메시지가 표시됩니다. 어떤 순서로 발생했는지와 실제 결과를 함께 적어주세요."
                required
              />
            </Field>

            {type === "BUG" ? (
              <>
                <Field label="기대 동작">
                  <textarea
                    className="min-h-20 w-full rounded-md border border-border-subtle p-3 text-sm"
                    maxLength={3000}
                    name="expectedBehavior"
                    placeholder="예: 컬럼 타입이 저장되고 새로고침 후에도 유지되어야 합니다."
                  />
                </Field>
              </>
            ) : null}

            <Field label="첨부 이미지">
              <div className="rounded-md border border-dashed border-border-subtle bg-surface-muted/50 px-3 py-2 hover:border-accent hover:bg-[var(--accent-muted)]">
                <input
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  id="feedback-attachments"
                  multiple
                  name="attachments"
                  onChange={handleAttachmentChange}
                  ref={fileInputRef}
                  type="file"
                />
                <label
                  className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3"
                  htmlFor="feedback-attachments"
                >
                  <span className="inline-flex size-8 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary">
                    <ImagePlus size={17} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-text-primary">
                      {selectedFiles.length > 0 ? `첨부 이미지 ${selectedFiles.length}개 선택됨` : "이미지 선택"}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-text-muted">최대 5개 · 파일당 10MB · 전체 30MB</span>
                  </span>
                  <span className="inline-flex h-8 items-center justify-center rounded-md border border-border-subtle bg-surface px-3 text-xs font-semibold text-text-secondary">
                    {selectedFiles.length > 0 ? "선택됨" : "선택"}
                  </span>
                </label>
              </div>
              <div className="mt-2 rounded-md border border-border-subtle bg-surface-muted/40 px-3 py-2">
                {selectedFiles.length > 0 ? (
                  <ul className="space-y-1">
                    {selectedFiles.map((file, index) => (
                      <li className="flex min-w-0 items-center justify-between gap-3 text-xs" key={`${file.name}-${file.size}-${index}`}>
                        <span className="min-w-0 truncate font-medium text-text-secondary">{file.name}</span>
                        <span className="ml-auto shrink-0 text-text-muted">{formatFileSize(file.size)}</span>
                        <button
                          aria-label={`${file.name} 첨부 삭제`}
                          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface hover:text-[var(--danger-text)]"
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            removeSelectedAttachment(index);
                          }}
                          type="button"
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-text-muted">선택한 이미지 없음</p>
                )}
              </div>
              {fileError ? <p className="mt-2 text-xs font-semibold text-[var(--danger-text)]">{fileError}</p> : null}
            </Field>
          </div>

          <div className="border-t border-border-subtle p-4">
            <button
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isPending}
              type="submit"
            >
              {isPending ? <Loader2 className="animate-spin" size={16} aria-hidden /> : <Send size={16} aria-hidden />}
              제출하기
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-text-primary">{label}</span>
      {children}
    </label>
  );
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))}KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

function toAttachmentFileLike(file: File) {
  return {
    name: file.name,
    size: file.size,
    type: file.type,
  };
}

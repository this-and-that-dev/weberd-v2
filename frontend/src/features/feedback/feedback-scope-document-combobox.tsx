"use client";

import { ChevronDown } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type { FeedbackReviewScopeDocumentOption } from "@/server/feedback/reviews";

type FormAction = (formData: FormData) => void | Promise<void>;

type FeedbackScopeDocumentComboboxProps = {
  action: FormAction;
  currentPath?: string | null;
  documents: FeedbackReviewScopeDocumentOption[];
  reviewId: string;
};

export function FeedbackScopeDocumentCombobox({
  action,
  currentPath,
  documents,
  reviewId,
}: FeedbackScopeDocumentComboboxProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const initialDocument = documents.find((document) => document.path === currentPath);
  const [displayValue, setDisplayValue] = useState(initialDocument ? getDocumentLabel(initialDocument) : currentPath ?? "");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedPath = resolveSubmittedPath(displayValue, documents);
  const isSubmittable = Boolean(selectedPath);
  const filteredDocuments = useMemo(() => {
    const query = displayValue.trim().toLowerCase();

    if (!query) {
      return documents.slice(0, 8);
    }

    return documents
      .filter((document) => {
        const haystack = `${getDocumentLabel(document)} ${document.title} ${document.fileName} ${document.path}`.toLowerCase();
        return haystack.includes(query);
      })
      .slice(0, 8);
  }, [displayValue, documents]);

  function selectDocument(document: FeedbackReviewScopeDocumentOption) {
    setDisplayValue(getDocumentLabel(document));
    setIsOpen(false);
  }

  return (
    <form action={action} className="grid gap-2">
      <input name="reviewId" type="hidden" value={reviewId} />
      <input name="scopeDocumentPath" type="hidden" value={selectedPath} />
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <label className="sr-only" htmlFor={inputId}>
            기준 문서 검색
          </label>
          <input
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-expanded={isOpen}
            aria-label="기준 문서 검색 또는 직접 입력"
            autoComplete="off"
            className="h-9 w-full rounded-md border border-border-subtle bg-surface px-2.5 py-1.5 pr-8 text-xs outline-none focus:border-accent focus:ring-2 focus:ring-accent-muted"
            id={inputId}
            onBlur={() => setIsOpen(false)}
            onChange={(event) => {
              setDisplayValue(event.currentTarget.value);
              setActiveIndex(0);
              setIsOpen(true);
            }}
            onFocus={() => {
              setActiveIndex(0);
              setIsOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setIsOpen(false);
                return;
              }

              if (event.key === "ArrowDown") {
                event.preventDefault();
                setIsOpen(true);
                setActiveIndex((currentIndex) => Math.min(currentIndex + 1, Math.max(filteredDocuments.length - 1, 0)));
                return;
              }

              if (event.key === "ArrowUp") {
                event.preventDefault();
                setIsOpen(true);
                setActiveIndex((currentIndex) => Math.max(currentIndex - 1, 0));
                return;
              }

              if (event.key === "Enter" && isOpen && filteredDocuments.length > 0) {
                event.preventDefault();
                selectDocument(filteredDocuments[activeIndex] ?? filteredDocuments[0]);
              }
            }}
            placeholder="문서명 또는 파일명 입력"
            required
            role="combobox"
            type="text"
            value={displayValue}
          />
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-text-muted" size={14} aria-hidden />
          {isOpen ? (
            <div
              className="absolute left-0 right-0 top-[calc(100%+2px)] z-20 max-h-56 overflow-auto rounded-md border border-border-subtle bg-surface py-1 text-xs shadow-lg"
              id={listboxId}
              role="listbox"
            >
              {filteredDocuments.length > 0 ? (
                filteredDocuments.map((document, index) => (
                  <button
                    aria-selected={index === activeIndex}
                    className={`flex w-full min-w-0 flex-col px-2 py-1.5 text-left hover:bg-accent-muted hover:text-accent ${
                      index === activeIndex ? "bg-accent-muted text-accent" : "text-text-primary"
                    }`}
                    key={document.path}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      selectDocument(document);
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                    role="option"
                    type="button"
                  >
                    <span className="truncate font-semibold">{document.title}</span>
                    <span className="mt-0.5 truncate text-[11px] text-text-muted">{document.fileName}</span>
                    <code className="mt-0.5 w-full truncate font-mono text-[11px] text-text-muted">{document.path}</code>
                  </button>
                ))
              ) : (
                <p className="px-2 py-1.5 text-text-muted">일치하는 문서 없음</p>
              )}
            </div>
          ) : null}
        </div>
        <button
          className="h-9 rounded-md border border-[#c9d6f5] bg-[#eef3ff] px-3 text-xs font-bold text-accent hover:bg-accent-muted disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!isSubmittable}
          type="submit"
        >
          선택
        </button>
      </div>
      <p className="text-[11px] leading-5 text-text-muted">
        {isSubmittable
          ? "기준 문서를 변경하면 현재 검토 내용 재확인이 필요합니다."
          : "목록에서 문서를 선택하거나 docs/ 경로를 직접 입력하세요."}
      </p>
    </form>
  );
}

function getDocumentLabel(document: FeedbackReviewScopeDocumentOption) {
  return `${document.title} / ${document.fileName}`;
}

function resolveSubmittedPath(value: string, documents: FeedbackReviewScopeDocumentOption[]) {
  const trimmedValue = value.trim();
  const matchedDocument = documents.find((document) => {
    return (
      getDocumentLabel(document) === trimmedValue ||
      document.fileName === trimmedValue ||
      document.path === trimmedValue ||
      document.title === trimmedValue
    );
  });

  if (matchedDocument) {
    return matchedDocument.path;
  }

  return trimmedValue.startsWith("docs/") ? trimmedValue : "";
}

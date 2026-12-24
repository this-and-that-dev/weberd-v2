"use client";

import { useEffect, useState } from "react";
import { Maximize2, X } from "lucide-react";

type FeedbackAttachmentGalleryItem = {
  deletedAt: string | null;
  id: string;
  originalFileName: string;
};

type FeedbackAttachmentGalleryProps = {
  attachments: FeedbackAttachmentGalleryItem[];
  feedbackId: string;
};

export function FeedbackAttachmentGallery({ attachments, feedbackId }: FeedbackAttachmentGalleryProps) {
  const [selectedAttachment, setSelectedAttachment] = useState<FeedbackAttachmentGalleryItem | null>(null);
  const [missingAttachmentIds, setMissingAttachmentIds] = useState<Set<string>>(() => new Set());

  function markAttachmentMissing(attachmentId: string) {
    setMissingAttachmentIds((currentIds) => new Set(currentIds).add(attachmentId));
  }

  useEffect(() => {
    if (!selectedAttachment) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedAttachment(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selectedAttachment]);

  if (attachments.length === 0) {
    return (
      <section className="mt-6">
        <h2 className="text-sm font-bold">첨부파일</h2>
        <p className="mt-2 text-sm text-text-secondary">첨부파일이 없습니다.</p>
      </section>
    );
  }

  return (
    <section className="mt-6">
      <h2 className="text-sm font-bold">첨부파일</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {attachments.map((attachment) => {
          const imagePath = getFeedbackAttachmentPath(feedbackId, attachment.id);
          const isMissing = missingAttachmentIds.has(attachment.id);

          return (
            <li key={attachment.id}>
              {attachment.deletedAt ? (
                <AttachmentUnavailable message="보관 기간 만료로 삭제됨" />
              ) : isMissing ? (
                <AttachmentUnavailable message="첨부파일을 찾을 수 없음" />
              ) : (
                <button
                  className="group block w-40 overflow-hidden rounded-md border border-border-subtle bg-surface-muted text-left hover:border-accent"
                  onClick={() => setSelectedAttachment(attachment)}
                  type="button"
                >
                  <span className="block h-24 bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Authenticated attachment API responses should not go through the image optimizer. */}
                    <img
                      alt={attachment.originalFileName}
                      className="h-full w-full object-contain"
                      onError={() => markAttachmentMissing(attachment.id)}
                      src={imagePath}
                    />
                  </span>
                  <span className="flex h-8 items-center justify-between gap-2 bg-black/70 px-2.5 text-xs font-medium text-white">
                    <span className="min-w-0 truncate">{attachment.originalFileName}</span>
                    <Maximize2 className="shrink-0 opacity-80 transition group-hover:opacity-100" size={14} aria-hidden />
                  </span>
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {selectedAttachment ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="첨부 이미지 확대 보기">
          <button className="absolute inset-0 cursor-default" onClick={() => setSelectedAttachment(null)} type="button">
            <span className="sr-only">닫기</span>
          </button>
          <div className="relative z-10 flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-md bg-surface shadow-xl">
            <div className="flex h-12 items-center justify-between gap-3 border-b border-border-subtle px-4">
              <p className="min-w-0 truncate text-sm font-semibold">{selectedAttachment.originalFileName}</p>
              <button
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                onClick={() => setSelectedAttachment(null)}
                type="button"
              >
                <X size={16} aria-hidden />
                <span className="sr-only">닫기</span>
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center bg-black p-3">
              {missingAttachmentIds.has(selectedAttachment.id) ? (
                <p className="text-sm font-semibold text-white">첨부파일을 찾을 수 없음</p>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- Authenticated attachment API responses should not go through the image optimizer. */}
                  <img
                    alt={selectedAttachment.originalFileName}
                    className="max-h-[calc(90dvh-4.5rem)] w-auto max-w-full object-contain"
                    onError={() => markAttachmentMissing(selectedAttachment.id)}
                    src={getFeedbackAttachmentPath(feedbackId, selectedAttachment.id)}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function AttachmentUnavailable({ message }: { message: string }) {
  return (
    <div className="flex min-h-32 w-40 items-center justify-center rounded-md border border-border-subtle bg-surface-muted p-3 text-center text-xs text-text-muted">
      {message}
    </div>
  );
}

function getFeedbackAttachmentPath(feedbackId: string, attachmentId: string) {
  return `/api/feedback/${encodeURIComponent(feedbackId)}/attachments/${encodeURIComponent(attachmentId)}`;
}

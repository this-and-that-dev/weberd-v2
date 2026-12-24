import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowUp, ChevronDown, ChevronRight, ExternalLink, PencilLine, Trash2 } from "lucide-react";
import { FeedbackReviewApprovalStatus } from "@prisma/client";
import type { FeedbackStatus } from "@prisma/client";
import {
  addFeedbackReviewEntryAction,
  completeFeedbackReviewStageAction,
  deleteFeedbackReviewEntryAction,
  deletePendingFeedbackReviewAction,
  updateFeedbackReviewEntryAction,
  updateFeedbackReviewApprovalAction,
  updateFeedbackReviewScopeAction,
  updateFeedbackStatusAction,
} from "@/server/actions/feedback";
import {
  feedbackStatusLabels,
  formatFeedbackDate,
  formatFeedbackReviewValue,
  formatFeedbackTimelineDate,
  formatUserAgentSummary,
} from "@/features/feedback/feedback-format";
import { FeedbackAttachmentGallery } from "@/features/feedback/feedback-attachment-gallery";
import { FeedbackScopeDocumentCombobox } from "@/features/feedback/feedback-scope-document-combobox";
import { FeedbackSeverityBadge } from "@/features/feedback/feedback-severity-icon";
import { FeedbackTypeBadge } from "@/features/feedback/feedback-type-icon";
import type { getFeedbackDetail } from "@/server/feedback/queries";
import { FEEDBACK_REVIEW_NO_CHANGE_MARKER } from "@/server/feedback/reviews";
import type {
  FeedbackReviewPermission,
  FeedbackReviewScopeDocumentOption,
} from "@/server/feedback/reviews";

const feedbackReviewApprovalStatusLabels: Record<string, string> = {
  PENDING: "판단 대기",
  APPROVED: "승인",
  REJECTED: "반려",
};

type FeedbackDetailProps = {
  currentUserId: string;
  feedback: NonNullable<Awaited<ReturnType<typeof getFeedbackDetail>>>;
  listReturnPath: string;
  reviewPermission: FeedbackReviewPermission;
  scopeDocuments: FeedbackReviewScopeDocumentOption[];
};

export function FeedbackDetail({ currentUserId, feedback, listReturnPath, reviewPermission, scopeDocuments }: FeedbackDetailProps) {
  const publicFinalSummary = feedback.reviews.find((review) => review.finalSummary)?.finalSummary;
  const currentUrlLink = getSafeExternalUrl(feedback.currentUrl);
  const currentUrlTitle = getCurrentUrlTitle(feedback);
  const isResolved = feedback.status === "RESOLVED";
  const userAgentSummary = formatUserAgentSummary(feedback.userAgent);

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="rounded-md border border-border-subtle bg-surface p-5">
        <Link className="mb-4 inline-flex h-8 items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary" href={listReturnPath}>
          <ArrowLeft size={14} aria-hidden />
          피드백 목록으로 가기
        </Link>
        <h1 className="mt-4 text-2xl font-bold">{feedback.title}</h1>
        <p className="mt-2 text-sm text-text-secondary">
          {feedback.authorNameSnapshot} · {formatFeedbackDate(feedback.createdAt)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <FeedbackTypeBadge type={feedback.type} />
          <FeedbackSeverityBadge severity={feedback.severity} />
          <StatusChangeForm feedbackId={feedback.id} readOnly={isResolved} status={feedback.status} />
        </div>
        {isResolved ? (
          <p className="mt-3 rounded-md border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-semibold text-text-secondary">
            처리 완료된 피드백은 수정할 수 없습니다.
          </p>
        ) : null}

        <ContentBlock title="오류/요청 위치" value={feedback.locationDescription} />
        <ContentBlock title="내용" value={feedback.description} />
        <ContentBlock title="기대 동작" value={feedback.expectedBehavior} />
        <FeedbackAttachmentGallery
          attachments={feedback.attachments.map((attachment) => ({
            deletedAt: attachment.deletedAt ? attachment.deletedAt.toISOString() : null,
            id: attachment.id,
            originalFileName: attachment.originalFileName,
          }))}
          feedbackId={feedback.id}
        />
        {publicFinalSummary && !reviewPermission.canViewReview ? (
          <section className="mt-6 rounded-md border border-border-subtle bg-surface-muted p-4">
            <h2 className="text-sm font-bold">최종 반영 요약</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-secondary">{publicFinalSummary}</p>
          </section>
        ) : null}
        {reviewPermission.canViewReview ? (
          <FeedbackReviewPanel
            currentUserId={currentUserId}
            feedback={feedback}
            readOnly={isResolved}
            reviewPermission={reviewPermission}
            scopeDocuments={scopeDocuments}
          />
        ) : null}
      </section>

      <aside className="space-y-4">
        <section className="rounded-md border border-border-subtle bg-surface p-4">
          <h2 className="text-sm font-bold">수집 정보</h2>
          <CurrentUrlInfoRow href={currentUrlLink} title={currentUrlTitle} value={feedback.currentUrl} />
          <InfoRow label="화면" value={feedback.routeLabel} />
          <InfoRow label="프로젝트" value={feedback.collectedProject?.name ?? feedback.projectId} />
          <InfoRow label="업무 폴더" value={feedback.collectedFolder?.name ?? feedback.folderId} />
          <InfoRow label="다이어그램" value={feedback.collectedDiagram?.name ?? feedback.diagramId} />
          <InfoRow label="테이블" value={feedback.collectedTable?.name ?? feedback.tableId} />
          <EnvironmentInfoRow value={userAgentSummary.summary} userAgent={feedback.userAgent} />
          <InfoRow label="회신 필요" value={feedback.needsResponse ? "예" : "아니오"} />
          <InfoRow label="검토 시각" value={feedback.reviewedAt ? formatFeedbackDate(feedback.reviewedAt) : null} />
          <InfoRow label="완료 시각" value={feedback.resolvedAt ? formatFeedbackDate(feedback.resolvedAt) : null} />
        </section>
      </aside>
    </div>
  );
}

function FeedbackReviewPanel({
  currentUserId,
  feedback,
  readOnly = false,
  reviewPermission,
  scopeDocuments,
}: Omit<FeedbackDetailProps, "listReturnPath"> & { readOnly?: boolean }) {
  const currentReview = feedback.reviews.at(-1) ?? null;
  const stageState = currentReview ? getReviewStageState(currentReview) : null;
  const showProgressStage = Boolean(
    stageState &&
      (stageState.currentStage === "progress" ||
        stageState.currentStage === "apply" ||
        stageState.progressDone ||
        stageState.applyDone),
  );
  const showApplyStage = Boolean(stageState && (stageState.currentStage === "apply" || stageState.applyDone));
  const canActOnReviewStage = !readOnly && stageState?.currentStage === "review";
  const canActOnProgressStage = !readOnly && stageState?.currentStage === "progress";
  const canActOnApplyStage = !readOnly && stageState?.currentStage === "apply";

  return (
    <section className="mt-6" aria-label="피드백 리뷰">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold">피드백 리뷰</h2>
          <p className="mt-1 text-xs text-text-muted">단계별 최종 내용과 진행 기록을 함께 관리합니다.</p>
        </div>
        {!currentReview && reviewPermission.canRequestReview && !readOnly ? (
          <button
            className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-strong"
            type="button"
          >
            검토 요청
          </button>
        ) : null}
      </div>

      {currentReview && stageState ? <ReviewProgress stageState={stageState} /> : null}

      <div className="mt-4 space-y-3">
        {!currentReview ? (
          <p className="rounded-md border border-dashed border-border-subtle bg-surface px-3 py-4 text-sm text-text-secondary">
            아직 리뷰 기록이 없습니다.
          </p>
        ) : (
          <>
            <ReviewStageCard
              current={stageState?.currentStage === "review"}
              statusLabel={getReviewStageStatusLabel(currentReview)}
              summary="기준 문서와 검토 결과를 바탕으로 진행 기준을 정리합니다."
              title="검토"
            >
              <ReviewValueList>
                <ReviewValue label="기획서 기준 불일치" value={currentReview.requirementFindings} />
                <ReviewValue label="수정 방향/결과" value={currentReview.proposedFix} />
                <ReviewValue label="기준 문서">
                  <ReviewScopeDocumentControl
                    currentPath={currentReview.scopeDocumentPath}
                    canApprove={reviewPermission.canApproveReviewResult && !readOnly}
                    reviewId={currentReview.id}
                    scopeDocuments={scopeDocuments}
                  />
                </ReviewValue>
              </ReviewValueList>

              <ScopeDocumentCandidates
                candidates={getScopeDocumentCandidates(currentReview.scopeDocumentCandidates)}
                canApprove={reviewPermission.canApproveReviewResult && !readOnly}
                reviewId={currentReview.id}
              />

              <ReviewConversation
                currentUserId={currentUserId}
                placeholder="검토 결과에 대한 피드백이나 다시 검토할 내용을 입력하세요."
                readOnly={!canActOnReviewStage}
                review={currentReview}
                reviewPermission={reviewPermission}
                stage="REVIEW"
                submitLabel="피드백 보내기"
              />

              {canActOnReviewStage ? (
                <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
                  {reviewPermission.canRequestReview && ["REQUESTED", "NEEDS_SCOPE_DOCUMENT"].includes(currentReview.status) ? (
                    <form action={deletePendingFeedbackReviewAction}>
                      <input name="reviewId" type="hidden" value={currentReview.id} />
                      <button className="h-8 rounded-md border border-[var(--danger-border)] px-3 text-xs font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-bg)]" type="submit">
                        리뷰 요청 취소
                      </button>
                    </form>
                  ) : null}
                  {reviewPermission.canApproveReviewResult ? (
                    <>
                      <form action={completeFeedbackReviewStageAction}>
                        <input name="reviewId" type="hidden" value={currentReview.id} />
                        <input name="completionIntent" type="hidden" value="NO_CHANGE" />
                        <button className="h-8 rounded-md border border-border-subtle px-3 text-xs font-semibold text-text-secondary" type="submit">
                          수정 불필요로 검토 완료
                        </button>
                      </form>
                      <form action={completeFeedbackReviewStageAction}>
                        <input name="reviewId" type="hidden" value={currentReview.id} />
                        <input name="completionIntent" type="hidden" value="PROGRESS" />
                        <button className="h-8 rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-strong" type="submit">
                          검토 완료 및 진행/테스트로 이동
                        </button>
                      </form>
                    </>
                  ) : null}
                </div>
              ) : null}
            </ReviewStageCard>

            {showProgressStage ? (
              <ReviewStageCard
                current={stageState?.currentStage === "progress"}
                statusLabel={getProgressStageStatusLabel(currentReview)}
                summary="수정 내용과 테스트 결과를 기록하고 반영 예정 내용을 정리합니다."
                title="진행 및 테스트"
              >
                <ReviewValueList>
                  <ReviewValue label="진행 기준 요약 스냅샷" value={currentReview.proposedFix ?? currentReview.summary} />
                  <ReviewValue label="수정 결과" value={currentReview.proposedFix} />
                  <ReviewValue label="테스트 결과" value={currentReview.testResult} />
                  <ReviewValue label="브랜치" value={currentReview.branchName} />
                  <ReviewValue label="변경 파일">
                    <ChangedFilesSummary value={currentReview.changedFiles} />
                  </ReviewValue>
                  <ReviewValue label="커밋 내용" value={currentReview.commitHash} />
                  <ReviewValue label="반영 예정 요약" value={currentReview.finalSummaryDraft ?? currentReview.finalSummary} />
                </ReviewValueList>

                <ReviewConversation
                  currentUserId={currentUserId}
                  placeholder="수정 결과, 변경 파일, 커밋, 테스트 결과에 대한 피드백을 입력하세요."
                  readOnly={!canActOnProgressStage}
                  review={currentReview}
                  reviewPermission={reviewPermission}
                  stage="PROGRESS_TEST"
                  submitLabel="피드백 보내기"
                />

                {canActOnProgressStage ? (
                  <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
                    <form action={addFeedbackReviewEntryAction}>
                      <input name="reviewId" type="hidden" value={currentReview.id} />
                      <input name="stage" type="hidden" value="PROGRESS_TEST" />
                      <input name="requestRerun" type="hidden" value="true" />
                      <input name="content" type="hidden" value="재진행 요청" />
                      <button className="h-8 rounded-md border border-border-subtle px-3 text-xs font-semibold text-text-secondary" type="submit">
                        재진행 요청
                      </button>
                    </form>
                    <form action={completeFeedbackReviewStageAction}>
                      <input name="reviewId" type="hidden" value={currentReview.id} />
                      <input name="completionIntent" type="hidden" value="PROGRESS_DONE" />
                      <button className="h-8 rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-strong" type="submit">
                        진행/테스트 완료 및 반영 단계로 이동
                      </button>
                    </form>
                  </div>
                ) : null}
              </ReviewStageCard>
            ) : null}

            {showApplyStage ? (
              <ReviewStageCard
                current={stageState?.currentStage === "apply"}
                statusLabel={getApplyStageStatusLabel(currentReview)}
                summary="진행 및 테스트 완료 후 반영 정보와 피드백 작성자에게 전달할 문구를 확정합니다."
                title="반영"
              >
                <ReviewValueList>
                  <ReviewValue label="반영 예정 요약" value={currentReview.finalSummaryDraft ?? currentReview.proposedFix} />
                  <ReviewValue label="최종 반영 요약" value={currentReview.finalSummary} />
                  <ReviewValue label="반영 상태" value={feedbackReviewApprovalStatusLabels[currentReview.approvalStatus] ?? currentReview.approvalStatus} />
                  <ReviewValue label="반영 대상" value={`${feedback.routeLabel || "피드백"} · ${feedback.id}`} />
                  <ReviewValue label="관련 커밋" value={currentReview.squashMergeCommitHash ?? currentReview.commitHash} />
                  <ReviewValue label="테스트 확인" value={currentReview.testResult} />
                </ReviewValueList>

                {canActOnApplyStage && reviewPermission.canApproveReviewResult ? (
                  <form action={updateFeedbackReviewApprovalAction} className="grid gap-2">
                    <input name="reviewId" type="hidden" value={currentReview.id} />
                    <input name="approvalStatus" type="hidden" value={FeedbackReviewApprovalStatus.APPROVED} />
                    <label className="text-xs font-bold text-text-secondary" htmlFor={`final-summary-${currentReview.id}`}>
                      작성자 전달 문구
                    </label>
                    <div className="relative rounded-md border border-border-subtle bg-surface shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent-muted">
                      <textarea
                        className="min-h-20 w-full resize-none rounded-md border-0 bg-transparent px-3 py-3 pr-16 text-sm outline-none"
                        defaultValue={currentReview.finalSummaryDraft ?? currentReview.finalSummary ?? ""}
                        id={`final-summary-${currentReview.id}`}
                        name="finalSummary"
                        placeholder="피드백 작성자에게 최종으로 보여줄 내용을 입력하세요."
                      />
                      <button
                        className="absolute bottom-2 right-2 inline-flex h-8 items-center justify-center rounded-md bg-accent px-2.5 text-xs font-bold text-white hover:bg-accent-strong"
                        type="submit"
                        aria-label="전달 문구 저장"
                      >
                        저장
                      </button>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        className="h-8 rounded-md border border-border-subtle px-3 text-xs font-semibold text-text-secondary hover:bg-surface-muted"
                        name="approvalStatus"
                        type="submit"
                        value={FeedbackReviewApprovalStatus.REJECTED}
                      >
                        반영 보류
                      </button>
                      <button className="h-8 rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-strong" type="submit">
                        반영 완료
                      </button>
                    </div>
                  </form>
                ) : null}
              </ReviewStageCard>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

type FeedbackReviewItem = FeedbackDetailProps["feedback"]["reviews"][number];
type ReviewStageKey = "review" | "progress" | "apply";
type ReviewStageState = {
  applyDone: boolean;
  currentStage: ReviewStageKey | null;
  progressDone: boolean;
  reviewDone: boolean;
};

function ReviewProgress({ stageState }: { stageState: ReviewStageState }) {
  return (
    <div className="relative mt-4 grid grid-cols-3 items-start gap-2 rounded-md border border-border-subtle bg-surface px-3 py-3" aria-label="피드백 리뷰 단계">
      <span className={`absolute left-[16.666%] right-1/2 top-[42px] h-0.5 ${stageState.reviewDone ? "bg-[#c8d8ff]" : "bg-border-subtle"}`} aria-hidden />
      <span className={`absolute left-1/2 right-[16.666%] top-[42px] h-0.5 ${stageState.progressDone ? "bg-[#c8d8ff]" : "bg-border-subtle"}`} aria-hidden />
      <ProgressStep
        active={stageState.currentStage === "review"}
        done={stageState.reviewDone}
        label="검토"
        state={stageState.currentStage === "review" ? "현재 단계" : stageState.reviewDone ? "완료" : "대기"}
      />
      <ProgressStep
        active={stageState.currentStage === "progress"}
        done={stageState.progressDone}
        label="진행 및 테스트"
        state={stageState.currentStage === "progress" ? "현재 단계" : stageState.progressDone ? "완료" : "대기"}
      />
      <ProgressStep
        active={stageState.currentStage === "apply"}
        done={stageState.applyDone}
        label="반영"
        state={stageState.applyDone ? "완료" : stageState.currentStage === "apply" ? "현재 단계" : "대기"}
      />
    </div>
  );
}

function ProgressStep({
  active = false,
  done = false,
  label,
  state,
}: {
  active?: boolean;
  done?: boolean;
  label: string;
  state: string;
}) {
  return (
    <div className="relative z-10 grid min-w-0 justify-items-center gap-1.5 text-center" aria-current={active ? "step" : undefined}>
      <span className={`whitespace-nowrap text-[13px] font-extrabold ${active ? "text-accent" : done ? "text-text-primary" : "text-text-secondary"}`}>
        {label}
      </span>
      <span className={`inline-flex size-2.5 items-center justify-center rounded-full ${active ? "bg-accent shadow-[0_0_0_3px_var(--accent-muted)]" : done ? "bg-success" : "bg-border-subtle"}`} aria-hidden />
      <span className={`inline-flex min-h-5 items-center rounded-full px-2 text-[11px] font-extrabold ${active ? "bg-accent-muted text-accent" : done ? "bg-[var(--success-bg)] text-[var(--success-text)]" : "bg-surface-muted text-text-muted"}`}>
        {state}
      </span>
    </div>
  );
}

function ReviewStageCard({
  children,
  current = false,
  defaultOpen = false,
  statusLabel,
  summary,
  title,
}: {
  children: ReactNode;
  current?: boolean;
  defaultOpen?: boolean;
  statusLabel: string;
  summary: string;
  title: string;
}) {
  return (
    <details className={`group rounded-md border bg-surface ${current ? "border-accent" : "border-border-subtle"}`} open={defaultOpen || current}>
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-3 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[13px] font-extrabold">{title}</h3>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${current ? "bg-accent-muted text-accent" : "bg-surface-muted text-text-secondary"}`}>
              {statusLabel}
            </span>
          </div>
          <p className="mt-1 text-[13px] leading-5 text-text-muted">{summary}</p>
        </div>
        <span
          className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface-muted hover:text-text-primary"
          aria-hidden
        >
          <ChevronDown className="transition-transform group-open:rotate-180" size={17} strokeWidth={2.2} />
        </span>
      </summary>
      <div className="grid gap-3 border-t border-border-subtle p-3">{children}</div>
    </details>
  );
}

function ReviewValueList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid gap-2 rounded-md border border-border-subtle bg-surface p-3">{children}</dl>
  );
}

function ReviewScopeDocumentControl({
  canApprove,
  currentPath,
  reviewId,
  scopeDocuments,
}: {
  canApprove: boolean;
  currentPath: string | null;
  reviewId: string;
  scopeDocuments: FeedbackReviewScopeDocumentOption[];
}) {
  return (
    <div className="grid gap-1.5">
      {canApprove ? (
        <details className="group grid gap-2">
          <summary
            aria-label="기준 문서 다시 지정"
            className="flex cursor-pointer list-none items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-muted [&::-webkit-details-marker]:hidden"
          >
            <code className="min-w-0 break-all font-mono text-[13px] font-bold text-text-primary">{currentPath || "지정되지 않음"}</code>
            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-muted hover:text-accent">
              <ChevronRight className="transition-transform group-open:rotate-90" size={14} strokeWidth={2.2} aria-hidden />
            </span>
          </summary>
          <div className="grid gap-2 rounded-md border border-border-subtle bg-surface-muted px-2.5 py-2">
            <FeedbackScopeDocumentCombobox
              action={updateFeedbackReviewScopeAction}
              currentPath={currentPath}
              documents={scopeDocuments}
              reviewId={reviewId}
            />
          </div>
        </details>
      ) : (
        <code className="break-all font-mono text-[13px] font-bold text-text-primary">{currentPath || "지정되지 않음"}</code>
      )}
    </div>
  );
}

function ReviewValue({
  children,
  label,
  value,
}: {
  children?: ReactNode;
  label: string;
  value?: string | null;
}) {
  const content = children ?? formatFeedbackReviewValue(value, label);

  if (!content) {
    return null;
  }

  return (
    <div className="grid gap-1 text-[13px] leading-6">
      <dt className="text-[13px] font-extrabold text-text-muted">{label}</dt>
      <dd className="min-w-0 whitespace-pre-wrap text-text-primary">{content}</dd>
    </div>
  );
}

function ChangedFilesSummary({ value }: { value: unknown }) {
  const files = getChangedFiles(value);

  if (files.length === 0) {
    return <span className="text-text-muted">변경 파일 없음</span>;
  }

  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-semibold text-text-muted">
        {files.length}개 파일 변경 · 주요 파일: {getFileNameFromPath(files[0])}
      </span>
      <details className="rounded-md border border-border-subtle bg-surface-muted px-2.5 py-2">
        <summary className="cursor-pointer text-xs font-bold text-text-secondary hover:text-accent">변경 파일 목록 보기</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-text-secondary">
          {files.map((file) => (
            <li className="break-all" key={file}>{file}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function ScopeDocumentCandidates({
  canApprove,
  candidates,
  reviewId,
}: {
  canApprove: boolean;
  candidates: { path: string; reason: string | null }[];
  reviewId: string;
}) {
  if (candidates.length === 0) {
    return null;
  }

  return (
    <div className="rounded-md border border-border-subtle bg-surface-muted p-3 text-xs text-text-secondary">
      <p>기준 문서가 필요합니다. 후보 기획 문서를 확인하고 기준 문서를 지정해 주세요.</p>
      {canApprove ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {candidates.map((candidate) => (
            <form key={candidate.path} action={updateFeedbackReviewScopeAction}>
              <input name="reviewId" type="hidden" value={reviewId} />
              <input name="scopeDocumentPath" type="hidden" value={candidate.path} />
              <button
                className="max-w-full truncate rounded-md border border-border-subtle bg-surface px-2 py-1 text-xs font-semibold text-text-secondary hover:bg-surface-muted"
                title={candidate.reason ? `${candidate.path} · ${candidate.reason}` : candidate.path}
                type="submit"
              >
                후보 지정: {getFileNameFromPath(candidate.path)}
              </button>
            </form>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ReviewConversation({
  currentUserId,
  placeholder,
  readOnly,
  review,
  reviewPermission,
  stage,
  submitLabel,
}: {
  currentUserId: string;
  placeholder: string;
  readOnly: boolean;
  review: FeedbackReviewItem;
  reviewPermission: FeedbackReviewPermission;
  stage: "REVIEW" | "PROGRESS_TEST" | "APPLY";
  submitLabel: string;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-border-subtle bg-surface-muted">
      <ReviewTimeline currentUserId={currentUserId} embedded review={review} reviewPermission={reviewPermission} stage={stage} />
      {reviewPermission.canCommentReview && !readOnly ? (
        <div className="border-t border-border-subtle bg-surface">
          <ReviewEntryComposer placeholder={placeholder} reviewId={review.id} stage={stage} submitLabel={submitLabel} />
        </div>
      ) : null}
    </div>
  );
}

function ReviewTimeline({
  currentUserId,
  embedded = false,
  review,
  reviewPermission,
  stage,
}: {
  currentUserId: string;
  embedded?: boolean;
  review: FeedbackReviewItem;
  reviewPermission: FeedbackReviewPermission;
  stage: "REVIEW" | "PROGRESS_TEST" | "APPLY";
}) {
  const timelineEntries = getFeedbackReviewTimelineEntries(review, stage);
  const hasTimelineEntries = timelineEntries.length > 0;

  return (
    <div className={embedded ? "p-3" : "rounded-md border border-border-subtle bg-surface-muted p-3"}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-text-secondary">진행 기록</h4>
        <span className="text-[11px] font-semibold text-text-muted">권한자 피드백과 AI 응답</span>
      </div>
      <div className="grid gap-2">
        {timelineEntries.map((entry, index) => {
          const isPendingOwnEntry = Boolean(
            timelineEntries.at(-1) === entry &&
            entry.entries.length > 0 &&
            entry.authorId === currentUserId &&
            reviewPermission.canCommentReview,
          );
          return (
            <TimelineEntry
              align={entry.authorKind === "USER" ? "right" : "left"}
              author={getFeedbackReviewEntryAuthorLabel(entry, currentUserId)}
              key={`${entry.source}-${entry.id}-${index}`}
              state={isPendingOwnEntry ? "답변 대기" : undefined}
              time={formatFeedbackTimelineDate(entry.createdAt)}
            >
              {entry.entries.length > 0 ? (
                <PendingEntryActions canManage={isPendingOwnEntry} entry={entry} />
              ) : (
                entry.content
              )}
            </TimelineEntry>
          );
        })}
        {!hasTimelineEntries ? (
          <p className="rounded-md border border-dashed border-border-subtle bg-surface px-3 py-3 text-xs font-semibold text-text-muted">
            아직 진행 기록이 없습니다.
          </p>
        ) : null}
      </div>
    </div>
  );
}

type FeedbackReviewTimelineEntry = {
  authorId: string | null;
  authorKind: string;
  authorNameSnapshot: string | null;
  content: string;
  createdAt: Date;
  entries: FeedbackReviewItem["entries"];
  id: string;
  metadata: unknown;
  source: "entry" | "synthetic";
  type: string;
};

function getFeedbackReviewTimelineEntries(
  review: FeedbackReviewItem,
  stage: "REVIEW" | "PROGRESS_TEST" | "APPLY",
): FeedbackReviewTimelineEntry[] {
  const persistedEntries = getPersistedFeedbackReviewEntries(review, stage);
  const syntheticEntry = getSyntheticFeedbackReviewAiEntry(review, stage);

  const sortedEntries = [
    ...persistedEntries,
    ...(syntheticEntry && !persistedEntries.some((entry) => entry.type === "AI_RESPONSE") ? [syntheticEntry] : []),
  ]
    .filter(isFeedbackReviewTimelineDisplayEntry)
    .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());

  return groupFeedbackReviewTimelineEntries(sortedEntries);
}

function getPersistedFeedbackReviewEntries(
  review: FeedbackReviewItem,
  stage: "REVIEW" | "PROGRESS_TEST" | "APPLY",
): FeedbackReviewTimelineEntry[] {
  return review.entries
    .filter((entry) => entry.stage === stage || (stage === "REVIEW" && !entry.stage))
    .map((entry) => ({
      authorId: entry.authorId,
      authorKind: entry.authorKind,
      authorNameSnapshot: entry.authorNameSnapshot ?? null,
      content: getFeedbackReviewEntryTimelineContent(entry),
      createdAt: entry.createdAt,
      entries: entry.type === "USER_FEEDBACK" ? [entry] : [],
      id: entry.id,
      metadata: entry.metadata,
      source: "entry",
      type: entry.type,
    }));
}

function isFeedbackReviewTimelineDisplayEntry(entry: FeedbackReviewTimelineEntry) {
  return entry.type === "AI_RESPONSE" || entry.type === "USER_FEEDBACK";
}

function getSyntheticFeedbackReviewAiEntry(
  review: FeedbackReviewItem,
  stage: "REVIEW" | "PROGRESS_TEST" | "APPLY",
): FeedbackReviewTimelineEntry | null {
  let content: string | null | undefined = null;

  if (stage === "PROGRESS_TEST") {
    content = getFeedbackReviewProgressAiMessage(review);
  }

  if (stage === "REVIEW") {
    content = getFeedbackReviewReviewAiMessage(review);
  }

  if (!content) {
    return null;
  }

  return {
    authorId: null,
    authorKind: review.responseAuthorKind,
    authorNameSnapshot: review.responseAuthorNameSnapshot ?? null,
    content,
    createdAt: review.createdAt,
    entries: [],
    id: `${review.id}-${stage}-ai-response`,
    metadata: {
      responseAuthorModel: review.responseAuthorModel,
      responseAuthorNameSnapshot: review.responseAuthorNameSnapshot,
      responseAuthorProvider: review.responseAuthorProvider,
    },
    source: "synthetic",
    type: "AI_RESPONSE",
  };
}

function groupFeedbackReviewTimelineEntries(entries: FeedbackReviewTimelineEntry[]) {
  const groups: FeedbackReviewTimelineEntry[] = [];

  for (const entry of entries) {
    const lastGroup = groups.at(-1);

    if (lastGroup && canMergeFeedbackReviewTimelineEntries(lastGroup, entry)) {
      lastGroup.entries.push(...entry.entries);
      lastGroup.content = [lastGroup.content, entry.content].filter(Boolean).join("\n\n");
      lastGroup.createdAt = entry.createdAt;
      lastGroup.id = `${lastGroup.id}-${entry.id}`;
      continue;
    }

    groups.push({
      ...entry,
      entries: [...entry.entries],
    });
  }

  return groups;
}

function canMergeFeedbackReviewTimelineEntries(
  left: FeedbackReviewTimelineEntry,
  right: FeedbackReviewTimelineEntry,
) {
  return (
    left.type === "USER_FEEDBACK" &&
    right.type === "USER_FEEDBACK" &&
    left.authorKind === "USER" &&
    right.authorKind === "USER" &&
    left.authorId === right.authorId &&
    left.entries.length > 0 &&
    right.entries.length > 0
  );
}

function getFeedbackReviewReviewAiMessage(review: FeedbackReviewItem) {
  return (
    formatFeedbackReviewValue(review.proposedFix, "수정 방향/결과") ??
    formatFeedbackReviewValue(review.requirementFindings, "기획서 기준 불일치") ??
    review.summary
  );
}

function getFeedbackReviewProgressAiMessage(review: FeedbackReviewItem) {
  const result = formatFeedbackReviewValue(review.proposedFix, "수정 결과");

  return result;
}

function getFeedbackReviewEntryAuthorLabel(entry: FeedbackReviewTimelineEntry, currentUserId: string) {
  if (entry.authorKind === "AI") {
    return "AI";
  }

  if (entry.authorKind === "SYSTEM") {
    return "시스템";
  }

  if (entry.authorId === currentUserId) {
    return "나";
  }

  return entry.authorNameSnapshot ?? "권한자";
}

function getFeedbackReviewEntryTimelineContent(entry: FeedbackReviewItem["entries"][number]) {
  return getFeedbackReviewEntryMetadataRequestRerun(entry.metadata) ? `${entry.content}\n재진행 요청` : entry.content;
}

function getFeedbackReviewEntryMetadataRequestRerun(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return false;
  }

  return (metadata as { requestRerun?: unknown }).requestRerun === true;
}

function TimelineEntry({
  align = "left",
  author,
  children,
  state,
  time,
}: {
  align?: "left" | "right";
  author: string;
  children: ReactNode;
  state?: string;
  time: string;
}) {
  const isRight = align === "right";

  return (
    <div className={`grid max-w-[78%] gap-1 ${isRight ? "ml-auto justify-items-end" : "justify-items-start"}`}>
      <div className={`flex items-center gap-1.5 text-[11px] font-bold ${isRight ? "flex-row-reverse text-accent" : "text-text-secondary"}`}>
        <strong>{author}</strong>
        {state ? <span className="text-accent">{state}</span> : null}
      </div>
      <div className={`rounded-md border px-2.5 py-2 text-xs leading-5 ${isRight ? "border-[#c8d8ff] bg-[#f4f7ff]" : "border-border-subtle bg-surface"}`}>
        <div className="whitespace-pre-wrap">{children}</div>
      </div>
      <time className="px-0.5 text-[11px] font-semibold text-text-muted">{time}</time>
    </div>
  );
}

function PendingEntryActions({
  canManage,
  entry,
}: {
  canManage: boolean;
  entry: FeedbackReviewTimelineEntry;
}) {
  return (
    <div className="grid gap-1">
      {entry.entries.map((entry) => (
        <div
          className={`group/comment relative -mx-1 rounded-md px-1 pt-1 transition-colors hover:bg-white/60 focus-within:bg-white/60 ${canManage ? "pb-8" : "pb-1"}`}
          key={entry.id}
        >
          <p className="whitespace-pre-wrap">{getFeedbackReviewEntryTimelineContent(entry)}</p>
          {canManage ? (
            <div
              className="pointer-events-none absolute bottom-1 right-1 z-10 flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover/comment:pointer-events-auto group-hover/comment:opacity-100 group-focus-within/comment:pointer-events-auto group-focus-within/comment:opacity-100"
              data-comment-actions
            >
              <details className="group relative grid justify-items-end">
                <summary
                  className="inline-flex size-[26px] cursor-pointer list-none items-center justify-center rounded-full text-text-muted hover:bg-accent-muted hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
                  aria-label="피드백 수정"
                >
                  <PencilLine size={15} strokeWidth={1.8} aria-hidden />
                  <span className="sr-only">피드백 수정</span>
                </summary>
                <form className="absolute right-0 top-8 z-10 grid w-64 gap-2 rounded-md border border-border-subtle bg-surface p-2 shadow-sm" action={updateFeedbackReviewEntryAction}>
                  <input name="entryId" type="hidden" value={entry.id} />
                  <textarea
                    className="min-h-20 w-full resize-none rounded-md border border-border-subtle bg-surface px-2 py-2 text-xs leading-5 outline-none focus:border-accent"
                    defaultValue={entry.content}
                    name="content"
                    aria-label="피드백 수정 내용"
                  />
                  <div className="flex justify-end">
                    <button className="h-7 rounded-md bg-accent px-2.5 text-[11px] font-bold text-white hover:bg-accent-strong" type="submit">
                      저장
                    </button>
                  </div>
                </form>
              </details>
              <form action={deleteFeedbackReviewEntryAction}>
                <input name="entryId" type="hidden" value={entry.id} />
                <button
                  className="inline-flex size-[26px] items-center justify-center rounded-full text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
                  type="submit"
                  aria-label="피드백 삭제"
                >
                  <Trash2 size={15} strokeWidth={1.8} aria-hidden />
                  <span className="sr-only">피드백 삭제</span>
                </button>
              </form>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function ReviewEntryComposer({
  placeholder,
  requestRerun = false,
  reviewId,
  stage,
  submitLabel,
}: {
  placeholder: string;
  requestRerun?: boolean;
  reviewId: string;
  stage: "REVIEW" | "PROGRESS_TEST" | "APPLY";
  submitLabel: string;
}) {
  return (
    <form action={addFeedbackReviewEntryAction}>
      <input name="reviewId" type="hidden" value={reviewId} />
      <input name="stage" type="hidden" value={stage} />
      {requestRerun ? <input name="requestRerun" type="hidden" value="true" /> : null}
      <div className="relative bg-surface focus-within:bg-white">
        <textarea
          className="min-h-[84px] w-full resize-none overflow-hidden border-0 bg-transparent px-3 py-3 pr-16 text-sm outline-none [field-sizing:content]"
          name="content"
          placeholder={placeholder}
          required
        />
        <button
          className="absolute bottom-2 right-2 z-10 inline-flex size-9 items-center justify-center rounded-full bg-accent text-white transition-colors hover:bg-accent-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="submit"
          aria-label={submitLabel}
        >
          <ArrowUp className="pointer-events-none" size={16} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </form>
  );
}

function getReviewStageState(review: FeedbackReviewItem): ReviewStageState {
  if (isFeedbackReviewNoChange(review)) {
    return {
      applyDone: false,
      currentStage: null,
      progressDone: false,
      reviewDone: true,
    };
  }

  if (review.approvalStatus === FeedbackReviewApprovalStatus.APPROVED && review.finalSummary) {
    return {
      applyDone: true,
      currentStage: null,
      progressDone: true,
      reviewDone: true,
    };
  }

  if (
    review.approvalStatus === FeedbackReviewApprovalStatus.APPROVED ||
    review.approvalStatus === FeedbackReviewApprovalStatus.REJECTED ||
    (review.status === "CODE_UPDATED" && review.progressCompletedAt) ||
    review.status === "BRANCH_DELETE_REQUIRED"
  ) {
    return {
      applyDone: review.approvalStatus === FeedbackReviewApprovalStatus.APPROVED && Boolean(review.finalSummary),
      currentStage: "apply",
      progressDone: true,
      reviewDone: true,
    };
  }

  if (
    review.status === "CODE_UPDATED" ||
    review.status === "FAILED" ||
    (review.status === "REVIEWED" && hasFeedbackReviewStageTransition(review, "PROGRESS"))
  ) {
    return {
      applyDone: false,
      currentStage: "progress",
      progressDone: review.status === "CODE_UPDATED",
      reviewDone: true,
    };
  }

  return {
    applyDone: false,
    currentStage: "review",
    progressDone: false,
    reviewDone: false,
  };
}

function isFeedbackReviewNoChange(review: FeedbackReviewItem) {
  return review.status === "REVIEWED" && review.finalSummaryDraft === FEEDBACK_REVIEW_NO_CHANGE_MARKER;
}

function hasFeedbackReviewStageTransition(
  review: FeedbackReviewItem,
  completionIntent: "PROGRESS" | "PROGRESS_DONE",
) {
  return review.entries.some(
    (entry) =>
      entry.type === "STAGE_TRANSITION" &&
      getFeedbackReviewEntryCompletionIntent(entry.metadata) === completionIntent,
  );
}

function getFeedbackReviewEntryCompletionIntent(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return null;
  }

  const completionIntent = (metadata as { completionIntent?: unknown }).completionIntent;
  return typeof completionIntent === "string" ? completionIntent : null;
}

function getReviewStageStatusLabel(review: FeedbackReviewItem) {
  if (review.status === "NEEDS_SCOPE_DOCUMENT") {
    return "기준 문서 필요";
  }

  return getReviewStageState(review).reviewDone ? "완료" : "검토 중";
}

function getProgressStageStatusLabel(review: FeedbackReviewItem) {
  if (review.status === "FAILED") {
    return "실패";
  }

  if (getReviewStageState(review).progressDone) {
    return "완료";
  }

  if (getReviewStageState(review).currentStage === "progress") {
    return "진행 중";
  }

  return "대기";
}

function getApplyStageStatusLabel(review: FeedbackReviewItem) {
  if (review.approvalStatus === FeedbackReviewApprovalStatus.APPROVED) {
    return "승인";
  }

  if (review.approvalStatus === FeedbackReviewApprovalStatus.REJECTED) {
    return "반려";
  }

  return getReviewStageState(review).currentStage === "apply" ? "반영 대기" : "대기";
}

function getChangedFiles(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string").slice(0, 20);
}

function getScopeDocumentCandidates(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((candidate) => {
      if (!candidate || typeof candidate !== "object" || !("path" in candidate)) {
        return null;
      }

      const path = candidate.path;

      if (typeof path !== "string" || !path.startsWith("docs/")) {
        return null;
      }

      return {
        path,
        reason: "reason" in candidate && typeof candidate.reason === "string" ? candidate.reason : null,
      };
    })
    .filter((candidate): candidate is { path: string; reason: string | null } => Boolean(candidate))
    .slice(0, 5);
}

function getFileNameFromPath(value: string) {
  return value.split("/").filter(Boolean).at(-1) ?? value;
}

function StatusChangeForm({
  feedbackId,
  readOnly = false,
  status,
}: {
  feedbackId: string;
  readOnly?: boolean;
  status: FeedbackStatus;
}) {
  if (readOnly) {
    return (
      <span className="inline-flex h-7 items-center rounded-full border border-border-subtle bg-surface-muted px-2.5 text-xs font-semibold text-text-secondary">
        {feedbackStatusLabels[status]}
      </span>
    );
  }

  return (
    <form action={updateFeedbackStatusAction} className="inline-flex h-7 items-center overflow-hidden rounded-full border border-border-subtle bg-surface">
      <input name="feedbackId" type="hidden" value={feedbackId} />
      <label className="sr-only" htmlFor="feedback-status">
        상태
      </label>
      <select
        className="h-full border-0 bg-transparent pl-2.5 pr-1 text-xs font-semibold text-text-secondary outline-none"
        defaultValue={status}
        id="feedback-status"
        name="status"
      >
        {Object.entries(feedbackStatusLabels).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <button className="h-full border-l border-border-subtle px-2.5 text-xs font-semibold text-accent hover:bg-surface-muted" type="submit">
        상태 저장
      </button>
    </form>
  );
}

function ContentBlock({ title, value }: { title: string; value?: string | null }) {
  if (!value) {
    return null;
  }

  return (
    <section className="mt-6">
      <h2 className="text-sm font-bold">{title}</h2>
      <p className="mt-2 whitespace-pre-wrap rounded-md border border-border-subtle bg-surface-muted p-3 text-sm leading-6">{value}</p>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="mt-3 border-t border-border-subtle pt-3 first:mt-0 first:border-t-0 first:pt-0">
      <dt className="text-xs font-semibold text-text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-text-primary">{value || "수집되지 않음"}</dd>
    </div>
  );
}

function CurrentUrlInfoRow({ href, title, value }: { href?: string | null; title: string; value?: string | null }) {
  return (
    <div className="mt-3 border-t border-border-subtle pt-3 first:mt-0 first:border-t-0 first:pt-0">
      <dt className="text-xs font-semibold text-text-muted">현재 URL</dt>
      <dd className="mt-1 min-w-0 text-sm text-text-primary">
        {href ? (
          <a
            className="inline-flex max-w-full items-center gap-1.5 font-semibold text-accent hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
            href={href}
            rel="noreferrer noopener"
            target="_blank"
            title={value ?? title}
          >
            <span className="truncate">{title}</span>
            <ExternalLink className="shrink-0" size={14} aria-hidden />
          </a>
        ) : (
          <span className="break-words">{value || "수집되지 않음"}</span>
        )}
        {value ? (
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-text-muted hover:text-text-secondary">URL 보기</summary>
            <p className="mt-1 break-all rounded-md border border-border-subtle bg-surface-muted px-2 py-1.5 text-xs leading-5 text-text-secondary">
              {value}
            </p>
          </details>
        ) : null}
      </dd>
    </div>
  );
}

function EnvironmentInfoRow({ userAgent, value }: { userAgent?: string | null; value?: string | null }) {
  return (
    <div className="mt-3 border-t border-border-subtle pt-3 first:mt-0 first:border-t-0 first:pt-0">
      <dt className="text-xs font-semibold text-text-muted">실행 환경</dt>
      <dd className="mt-1 text-sm text-text-primary">
        <span className="break-words">{value || "수집되지 않음"}</span>
        {userAgent ? (
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-text-muted hover:text-text-secondary">User-Agent 보기</summary>
            <p className="mt-1 break-all rounded-md border border-border-subtle bg-surface-muted px-2 py-1.5 text-xs leading-5 text-text-secondary">
              {userAgent}
            </p>
          </details>
        ) : null}
      </dd>
    </div>
  );
}

function getCurrentUrlTitle(feedback: FeedbackDetailProps["feedback"]) {
  return feedback.pageTitle || feedback.routeLabel || feedback.currentUrl || "수집된 페이지";
}

function getSafeExternalUrl(value?: string | null) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

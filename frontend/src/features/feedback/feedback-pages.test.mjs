import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const listPageUrl = new URL("../../app/feedback/page.tsx", import.meta.url);
const detailPageUrl = new URL("../../app/feedback/[feedbackId]/page.tsx", import.meta.url);
const detailComponentUrl = new URL("./feedback-detail.tsx", import.meta.url);
const scopeDocumentComboboxUrl = new URL("./feedback-scope-document-combobox.tsx", import.meta.url);
const attachmentGalleryUrl = new URL("./feedback-attachment-gallery.tsx", import.meta.url);
const routeUrl = new URL("../../app/api/feedback/[feedbackId]/attachments/[attachmentId]/route.ts", import.meta.url);
const reviewWorkflowMockupUrl = new URL("../../../../docs/mockups/feedback-review-stage-workflow.html", import.meta.url);

test("feedback pages are protected and use hidden direct routes", () => {
  const listPage = readFileSync(listPageUrl, "utf8");
  const detailPage = readFileSync(detailPageUrl, "utf8");
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(listPage, /requireUser\("\/feedback"\)/);
  assert.match(detailPage, /requireUser\(`/);
  assert.match(listPage, /listFeedbackItems/);
  assert.match(detailPage, /getFeedbackDetail/);
  assert.match(detailComponent, /updateFeedbackStatusAction/);
  assert.match(detailComponent, /ArrowLeft/);
  assert.match(detailComponent, /피드백 목록으로 가기/);
  assert.doesNotMatch(detailComponent, />피드백 목록<\/Link>/);
});

test("feedback list defaults to new status on first inbox entry", () => {
  const listPage = readFileSync(listPageUrl, "utf8");
  const listComponent = readFileSync(new URL("./feedback-list.tsx", import.meta.url), "utf8");
  const querySource = readFileSync(new URL("../../server/feedback/queries.ts", import.meta.url), "utf8");

  assert.match(listPage, /const initialStatus = filters\.status \?\? "NEW"/);
  assert.match(listPage, /status: initialStatus/);
  assert.match(listComponent, /status: searchParams\.status \?\? "NEW"/);
  assert.match(listComponent, /value=\{filters\.status\}/);
  assert.match(querySource, /status = parseFeedbackStatus\(filters\.status\)/);
});

test("feedback inbox and detail use the same 1024px content width", () => {
  const listComponent = readFileSync(new URL("./feedback-list.tsx", import.meta.url), "utf8");
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const reviewWorkflowMockup = readFileSync(reviewWorkflowMockupUrl, "utf8");

  assert.match(listComponent, /mx-auto flex w-full max-w-5xl flex-col gap-4/);
  assert.match(detailComponent, /mx-auto grid w-full max-w-5xl gap-4 lg:grid-cols-\[minmax\(0,1fr\)_320px\]/);
  assert.match(reviewWorkflowMockup, /width: min\(100%, 1024px\);/);
  assert.doesNotMatch(listComponent, /max-w-6xl/);
  assert.doesNotMatch(detailComponent, /max-w-6xl/);
  assert.doesNotMatch(reviewWorkflowMockup, /width: min\(100%, 1180px\);/);
});

test("feedback detail orders body sections and previews image attachments", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const attachmentGallery = readFileSync(attachmentGalleryUrl, "utf8");

  assert.match(detailComponent, /title="오류\/요청 위치"[\s\S]+title="내용"[\s\S]+title="기대 동작"[\s\S]+FeedbackAttachmentGallery/);
  assert.doesNotMatch(detailComponent, /title="재현 절차"/);
  assert.match(attachmentGallery, /h-24/);
  assert.match(attachmentGallery, /flex h-8 items-center/);
  assert.match(attachmentGallery, /flex flex-wrap gap-2/);
  assert.match(attachmentGallery, /w-40/);
  assert.doesNotMatch(attachmentGallery, /<figcaption/);
  assert.doesNotMatch(attachmentGallery, /absolute inset-x-0 bottom-0/);
  assert.match(attachmentGallery, /role="dialog"/);
  assert.match(attachmentGallery, /첨부 이미지 확대 보기/);
  assert.match(attachmentGallery, /getFeedbackAttachmentPath/);
});

test("feedback attachment gallery shows a missing file state when an image cannot load", () => {
  const attachmentGallery = readFileSync(attachmentGalleryUrl, "utf8");

  assert.match(attachmentGallery, /missingAttachmentIds/);
  assert.match(attachmentGallery, /onError=\{\(\) => markAttachmentMissing\(attachment\.id\)\}/);
  assert.match(attachmentGallery, /첨부파일을 찾을 수 없음/);
});

test("feedback detail displays collected project context names before raw ids", () => {
  const querySource = readFileSync(new URL("../../server/feedback/queries.ts", import.meta.url), "utf8");
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(querySource, /collectedProject/);
  assert.match(querySource, /collectedFolder/);
  assert.match(querySource, /collectedDiagram/);
  assert.match(querySource, /collectedTable/);
  assert.match(detailComponent, /value=\{feedback\.collectedProject\?\.name \?\? feedback\.projectId\}/);
  assert.match(detailComponent, /value=\{feedback\.collectedFolder\?\.name \?\? feedback\.folderId\}/);
  assert.match(detailComponent, /value=\{feedback\.collectedDiagram\?\.name \?\? feedback\.diagramId\}/);
  assert.match(detailComponent, /value=\{feedback\.collectedTable\?\.name \?\? feedback\.tableId\}/);
});

test("feedback detail links the collected current url by page title and keeps the raw url collapsible", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /const currentUrlTitle = getCurrentUrlTitle\(feedback\)/);
  assert.match(detailComponent, /CurrentUrlInfoRow[\s\S]+href=\{currentUrlLink\}[\s\S]+title=\{currentUrlTitle\}[\s\S]+value=\{feedback\.currentUrl\}/);
  assert.match(detailComponent, /target="_blank"/);
  assert.match(detailComponent, /rel="noreferrer noopener"/);
  assert.match(detailComponent, /URL 보기/);
  assert.doesNotMatch(detailComponent, /원 URL 보기/);
  assert.match(detailComponent, /getCurrentUrlTitle/);
  assert.match(detailComponent, /ExternalLink/);
});

test("feedback detail blends status editing into the body header", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /<h1[\s\S]+FeedbackTypeBadge[\s\S]+FeedbackSeverityBadge[\s\S]+StatusChangeForm/);
  assert.match(detailComponent, /function StatusChangeForm/);
  assert.match(detailComponent, /action=\{updateFeedbackStatusAction\}/);
  assert.match(detailComponent, /상태 저장/);
  assert.doesNotMatch(detailComponent, /<h2 className="text-sm font-bold">상태 변경<\/h2>/);
});

test("feedback detail is read-only after the feedback is resolved", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const actionSource = readFileSync(new URL("../../server/actions/feedback.ts", import.meta.url), "utf8");
  const reviewsSource = readFileSync(new URL("../../server/feedback/reviews.ts", import.meta.url), "utf8");

  assert.match(detailComponent, /const isResolved = feedback\.status === "RESOLVED"/);
  assert.match(detailComponent, /<StatusChangeForm[\s\S]+readOnly=\{isResolved\}/);
  assert.match(detailComponent, /<FeedbackReviewPanel[\s\S]+readOnly=\{isResolved\}/);
  assert.match(detailComponent, /처리 완료된 피드백은 수정할 수 없습니다\./);
  assert.match(actionSource, /assertFeedbackIsEditable/);
  assert.match(actionSource, /처리 완료된 피드백은 수정할 수 없습니다\./);
  assert.match(reviewsSource, /assertFeedbackReviewEditable/);
  assert.match(reviewsSource, /feedback:\s*{\s*select:\s*{\s*status:\s*true/);
});

test("feedback detail shows staged review data through the review panel from detail query", () => {
  const detailPage = readFileSync(detailPageUrl, "utf8");
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailPage, /getFeedbackReviewPermissionForUser/);
  assert.match(detailComponent, /FeedbackReviewPanel/);
  assert.match(detailComponent, /reviewPermission\.canViewReview/);
  assert.match(detailComponent, /피드백 리뷰/);
  assert.match(detailComponent, /ReviewProgress/);
  assert.match(detailComponent, /getReviewStageState/);
  assert.match(detailComponent, /currentStage: "review"/);
  assert.match(detailComponent, /currentStage: "progress"/);
  assert.match(detailComponent, /currentStage: "apply"/);
  assert.match(detailComponent, /review\.status === "BRANCH_DELETE_REQUIRED"/);
  assert.match(detailComponent, /진행 기준 요약/);
  assert.match(detailComponent, /진행 및 테스트/);
  assert.match(detailComponent, /반영/);
  assert.match(detailComponent, /최종 반영 요약/);
  assert.match(detailComponent, /addFeedbackReviewEntryAction/);
  assert.match(detailComponent, /deletePendingFeedbackReviewAction/);
  assert.match(detailComponent, /completeFeedbackReviewStageAction/);
  assert.match(detailComponent, /검토 요청/);
  assert.doesNotMatch(detailComponent, /createFeedbackReviewAction/);
  assert.doesNotMatch(detailComponent, /검토 지시/);
  assert.doesNotMatch(detailComponent, /reviewInstruction/);
  assert.doesNotMatch(detailComponent, /리뷰 시작/);
  assert.match(detailComponent, /리뷰 요청 취소/);
  assert.doesNotMatch(detailComponent, /자동 검토 실행/);
  assert.doesNotMatch(detailComponent, /자동 검토 취소/);
  assert.match(detailComponent, /기준 문서 필요/);
  assert.match(detailComponent, /updateFeedbackReviewScopeAction/);
  assert.match(detailComponent, /updateFeedbackReviewApprovalAction/);
});

test("feedback review stage action buttons submit review completion intents", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const progressStage = detailComponent.slice(detailComponent.indexOf('title="진행 및 테스트"'), detailComponent.indexOf("{showApplyStage"));

  assert.match(detailComponent, /action=\{completeFeedbackReviewStageAction\}/);
  assert.match(detailComponent, /name="completionIntent" type="hidden" value="NO_CHANGE"/);
  assert.match(detailComponent, /name="completionIntent" type="hidden" value="PROGRESS"/);
  assert.match(detailComponent, />\s*수정 불필요로 검토 완료\s*<\/button>/);
  assert.match(detailComponent, />\s*검토 완료 및 진행\/테스트로 이동\s*<\/button>/);
  assert.doesNotMatch(detailComponent, />\s*수정 불필요로 검토 완료\s*<\/button>[\s\S]{0,180}type="button"/);
  assert.doesNotMatch(detailComponent, />\s*검토 완료 및 진행\/테스트로 이동\s*<\/button>[\s\S]{0,180}type="button"/);
  assert.match(progressStage, /action=\{addFeedbackReviewEntryAction\}[\s\S]+name="stage" type="hidden" value="PROGRESS_TEST"[\s\S]+name="requestRerun" type="hidden" value="true"[\s\S]+name="content" type="hidden" value="재진행 요청"/);
  assert.match(progressStage, />\s*재진행 요청\s*<\/button>/);
  assert.match(progressStage, /action=\{completeFeedbackReviewStageAction\}[\s\S]+name="completionIntent" type="hidden" value="PROGRESS_DONE"/);
  assert.match(progressStage, />\s*진행\/테스트 완료 및 반영 단계로 이동\s*<\/button>/);
  assert.doesNotMatch(progressStage, />\s*재진행 요청\s*<\/button>[\s\S]{0,180}type="button"/);
  assert.doesNotMatch(progressStage, />\s*진행\/테스트 완료 및 반영 단계로 이동\s*<\/button>[\s\S]{0,180}type="button"/);
  assert.match(detailComponent, /isFeedbackReviewNoChange\(review\)/);
});

test("feedback review body shows findings and fix direction as the main block", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /formatFeedbackReviewValue/);
  assert.match(detailComponent, /<ReviewValueList>[\s\S]+label="기획서 기준 불일치"[\s\S]+label="수정 방향\/결과"[\s\S]+label="기준 문서"[\s\S]+<ReviewScopeDocumentControl[\s\S]+<\/ReviewValueList>/);
  assert.doesNotMatch(detailComponent, /label="수정 방향\/결과"[\s\S]+<\/ReviewValueList>[\s\S]+<ReviewScopeDocumentControl/);
  assert.match(detailComponent, /<ReviewScopeDocumentControl[\s\S]+<\/ReviewScopeDocumentControl>|<ReviewScopeDocumentControl[\s\S]+\/>/);
  assert.match(detailComponent, /label="기획서 기준 불일치"/);
  assert.match(detailComponent, /label="수정 방향\/결과"/);
  assert.doesNotMatch(detailComponent, /label="진행 기준 요약" value=\{currentReview\.summary\}/);
  assert.match(detailComponent, /<ReviewValue label="기준 문서">/);
});

test("feedback review stages only reveal reached stages", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /const showProgressStage = Boolean\(/);
  assert.match(detailComponent, /const showApplyStage = Boolean\(/);
  assert.match(detailComponent, /const canActOnReviewStage = !readOnly && stageState\?\.currentStage === "review"/);
  assert.match(detailComponent, /const canActOnProgressStage = !readOnly && stageState\?\.currentStage === "progress"/);
  assert.match(detailComponent, /const canActOnApplyStage = !readOnly && stageState\?\.currentStage === "apply"/);
  assert.match(detailComponent, /\{showProgressStage \? \([\s\S]+title="진행 및 테스트"[\s\S]+\) : null\}/);
  assert.match(detailComponent, /\{showApplyStage \? \([\s\S]+title="반영"[\s\S]+\) : null\}/);
  assert.match(detailComponent, /hasFeedbackReviewStageTransition\(review, "PROGRESS"\)/);
  assert.match(detailComponent, /function hasFeedbackReviewStageTransition/);
  assert.doesNotMatch(detailComponent, /\["REVIEWED", "CODE_UPDATED", "FAILED"\]\.includes\(review\.status\)/);
  assert.match(detailComponent, /stageState\.reviewDone/);
  assert.match(detailComponent, /stageState\.currentStage === "progress"/);
  assert.match(detailComponent, /stageState\.currentStage === "apply"/);
  assert.match(detailComponent, /review\.status === "CODE_UPDATED" && review\.progressCompletedAt[\s\S]+currentStage: "apply"/);
  assert.match(detailComponent, /review\.status === "CODE_UPDATED"[\s\S]+currentStage: "progress"/);
  assert.doesNotMatch(detailComponent, /review\.status === "CODE_UPDATED" \|\|[\s\S]+currentStage: "apply"/);
});

test("feedback review hides previous stage inputs and action buttons after moving forward", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const reviewStage = detailComponent.slice(detailComponent.indexOf('title="검토"'), detailComponent.indexOf("{showProgressStage"));
  const progressStage = detailComponent.slice(detailComponent.indexOf('title="진행 및 테스트"'), detailComponent.indexOf("{showApplyStage"));
  const applyStage = detailComponent.slice(detailComponent.indexOf('title="반영"'));

  assert.match(reviewStage, /readOnly=\{!canActOnReviewStage\}/);
  assert.match(reviewStage, /\{canActOnReviewStage \? \(/);
  assert.doesNotMatch(reviewStage, /\{!readOnly \? \(/);
  assert.match(progressStage, /readOnly=\{!canActOnProgressStage\}/);
  assert.match(progressStage, /\{canActOnProgressStage \? \(/);
  assert.doesNotMatch(progressStage, /\{!readOnly \? \(/);
  assert.match(progressStage, /label="수정 결과"[\s\S]+label="테스트 결과"[\s\S]+label="브랜치"[\s\S]+label="변경 파일"[\s\S]+label="커밋 내용"[\s\S]+label="반영 예정 요약"/);
  assert.match(applyStage, /\{canActOnApplyStage && reviewPermission\.canApproveReviewResult \? \(/);
  assert.doesNotMatch(applyStage, /reviewPermission\.canApproveReviewResult && !readOnly \? \(/);
});

test("feedback review progress connector is centered on the stage dot", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /left-\[16\.666%\] right-1\/2 top-\[42px\] h-0\.5/);
  assert.match(detailComponent, /left-1\/2 right-\[16\.666%\] top-\[42px\] h-0\.5/);
  assert.doesNotMatch(detailComponent, /top-\[38px\] h-0\.5/);
});

test("feedback review timeline omits requester entry and keeps AI labels generic while preserving source metadata", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /author=\{getFeedbackReviewEntryAuthorLabel\(entry, currentUserId\)\}/);
  assert.match(detailComponent, /function getFeedbackReviewEntryAuthorLabel/);
  assert.match(detailComponent, /return "AI"/);
  assert.match(detailComponent, /metadata: \{/);
  assert.match(detailComponent, /responseAuthorNameSnapshot: review\.responseAuthorNameSnapshot/);
  assert.match(detailComponent, /responseAuthorProvider: review\.responseAuthorProvider/);
  assert.match(detailComponent, /responseAuthorModel: review\.responseAuthorModel/);
  assert.match(detailComponent, /권한자 피드백과 AI 응답/);
  assert.doesNotMatch(detailComponent, /author="요청자"/);
  assert.doesNotMatch(detailComponent, /author="Codex"/);
});

test("feedback review timeline separates review and progress AI responses", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /const timelineEntries = getFeedbackReviewTimelineEntries\(review, stage\)/);
  assert.match(detailComponent, /function getFeedbackReviewTimelineEntries/);
  assert.match(detailComponent, /getPersistedFeedbackReviewEntries\(review, stage\)/);
  assert.match(detailComponent, /getSyntheticFeedbackReviewAiEntry\(review, stage\)/);
  assert.match(detailComponent, /function getSyntheticFeedbackReviewAiEntry/);
  assert.match(detailComponent, /if \(stage === "PROGRESS_TEST"\) \{[\s\S]+content = getFeedbackReviewProgressAiMessage\(review\);[\s\S]+\}/);
  assert.match(detailComponent, /if \(stage === "REVIEW"\) \{[\s\S]+content = getFeedbackReviewReviewAiMessage\(review\);[\s\S]+\}/);
  assert.match(detailComponent, /formatFeedbackReviewValue\(review\.proposedFix, "수정 결과"\)/);
  assert.match(detailComponent, /return result;/);
  assert.match(detailComponent, /function getFeedbackReviewReviewAiMessage/);
  assert.match(detailComponent, /formatFeedbackReviewValue\(review\.proposedFix, "수정 방향\/결과"\)/);
  assert.match(detailComponent, /formatFeedbackReviewValue\(review\.requirementFindings, "기획서 기준 불일치"\)/);
  assert.match(detailComponent, /review\.summary/);
  assert.match(detailComponent, /formatFeedbackTimelineDate\(entry\.createdAt\)/);
  assert.match(detailComponent, /source: "synthetic"/);
  assert.match(detailComponent, /source: "entry"/);
  assert.match(detailComponent, /type: "AI_RESPONSE"/);
  assert.match(detailComponent, /createdAt: review\.createdAt/);
  assert.doesNotMatch(detailComponent, /time=\{formatFeedbackDate\(review\.updatedAt\)\}/);
  assert.doesNotMatch(detailComponent, /time=\{formatFeedbackTimelineDate\(review\.updatedAt\)\}/);
  assert.doesNotMatch(detailComponent, /source: "comment"/);
  assert.doesNotMatch(detailComponent, /time=\{formatFeedbackDate\(comment\.createdAt\)\}/);
  assert.doesNotMatch(detailComponent, /const aiMessage = review\.proposedFix \?\? review\.requirementFindings \?\? review\.summary/);
  assert.doesNotMatch(detailComponent, /const aiMessage =\s*formatFeedbackReviewValue\(review\.proposedFix/);
  assert.doesNotMatch(detailComponent, /function getFeedbackReviewProgressAiMessage[\s\S]+브랜치:/);
  assert.doesNotMatch(detailComponent, /function getFeedbackReviewProgressAiMessage[\s\S]+수정 결과:/);
  assert.doesNotMatch(detailComponent, /function getFeedbackReviewProgressAiMessage[\s\S]+테스트 결과:/);
  assert.doesNotMatch(detailComponent, /function getFeedbackReviewProgressAiMessage[\s\S]+진행 및 테스트 결과가 기록되었습니다/);
  assert.doesNotMatch(detailComponent, /const aiMessages = \[review\.requirementFindings, review\.proposedFix\]\.filter\(Boolean\)/);
  assert.doesNotMatch(detailComponent, /aiMessages\.join\("\\n\\n"\)/);
});

test("feedback review timeline does not render test result system entries as conversation messages", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /function isFeedbackReviewTimelineDisplayEntry/);
  assert.match(detailComponent, /entry\.type === "AI_RESPONSE"/);
  assert.match(detailComponent, /entry\.type === "USER_FEEDBACK"/);
  assert.match(detailComponent, /\.filter\(isFeedbackReviewTimelineDisplayEntry\)/);
  assert.doesNotMatch(detailComponent, /entry\.type === "TEST_RESULT"/);
});

test("feedback review composer is attached to the timeline panel", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /function ReviewConversation/);
  assert.match(detailComponent, /overflow-hidden rounded-md border border-border-subtle bg-surface-muted/);
  assert.match(detailComponent, /<ReviewTimeline currentUserId=\{currentUserId\} embedded review=\{review\} reviewPermission=\{reviewPermission\} stage=\{stage\} \/>/);
  assert.match(detailComponent, /border-t border-border-subtle bg-surface/);
  assert.match(detailComponent, /className=\{embedded \? "p-3" : "rounded-md border border-border-subtle bg-surface-muted p-3"\}/);
});

test("feedback review and progress stages use the same conversation panel shape", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const reviewWorkflowMockup = readFileSync(reviewWorkflowMockupUrl, "utf8");
  const reviewStage = detailComponent.slice(detailComponent.indexOf('title="검토"'), detailComponent.indexOf("{showProgressStage"));
  const progressStage = detailComponent.slice(detailComponent.indexOf('title="진행 및 테스트"'), detailComponent.indexOf("{showApplyStage"));
  const mockupReviewStage = reviewWorkflowMockup.slice(reviewWorkflowMockup.indexOf("<h3>검토</h3>"), reviewWorkflowMockup.indexOf("<h3>진행 및 테스트</h3>"));
  const mockupProgressStage = reviewWorkflowMockup.slice(reviewWorkflowMockup.indexOf("<h3>진행 및 테스트</h3>"), reviewWorkflowMockup.indexOf("<h3>반영</h3>"));

  assert.match(reviewStage, /<ReviewConversation[\s\S]+placeholder="검토 결과에 대한 피드백이나 다시 검토할 내용을 입력하세요\."/);
  assert.match(reviewStage, /stage="REVIEW"/);
  assert.match(progressStage, /<ReviewConversation[\s\S]+placeholder="수정 결과, 변경 파일, 커밋, 테스트 결과에 대한 피드백을 입력하세요\."/);
  assert.match(progressStage, /stage="PROGRESS_TEST"/);
  assert.match(mockupReviewStage, /<div class="b-conversation">[\s\S]+<div class="b-log">[\s\S]+<div class="b-input chat-composer">/);
  assert.match(mockupProgressStage, /<div class="b-conversation">[\s\S]+<div class="b-log">[\s\S]+<div class="b-input chat-composer">/);
  assert.match(mockupProgressStage, /aria-label="진행 및 테스트 피드백 입력"/);
});

test("feedback review textareas use the same modest radius as surrounding panels", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const commentComposer = detailComponent.slice(detailComponent.indexOf("function ReviewEntryComposer"));

  assert.match(commentComposer, /relative bg-surface focus-within:bg-white/);
  assert.match(commentComposer, /min-h-\[84px\] w-full resize-none overflow-hidden border-0 bg-transparent/);
  assert.match(commentComposer, /name="content"[\s\S]+required/);
  assert.match(commentComposer, /\[field-sizing:content\]/);
  assert.match(detailComponent, /min-h-20 w-full resize-none rounded-md border-0 bg-transparent/);
  assert.doesNotMatch(detailComponent, /rounded-2xl/);
  assert.doesNotMatch(commentComposer, /relative rounded-md border border-border-subtle bg-surface shadow-sm focus-within:border-accent/);
});

test("feedback review comment submit button uses the mockup up arrow icon", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.doesNotMatch(detailComponent, /Send/);
  assert.match(detailComponent, /import \{ ArrowLeft, ArrowUp,/);
  assert.match(detailComponent, /전달 문구 저장"[\s\S]+저장/);
  assert.match(detailComponent, /aria-label=\{submitLabel\}[\s\S]+<ArrowUp className="pointer-events-none" size=\{16\} strokeWidth=\{2\.4\} aria-hidden \/>/);
  assert.match(detailComponent, /inline-flex size-9 items-center justify-center rounded-full bg-accent text-white transition-colors hover:bg-accent-strong/);
  assert.match(detailComponent, /absolute bottom-2 right-2 z-10/);
  assert.match(detailComponent, /focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent/);
  assert.doesNotMatch(detailComponent, />\s*보내기\s*<\/button>/);
});

test("feedback review typography follows the review mockup scale", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /text-\[13px\] leading-5 text-text-muted/);
  assert.match(detailComponent, /text-\[13px\] font-extrabold/);
  assert.match(detailComponent, /<dl className="grid gap-2 rounded-md border border-border-subtle bg-surface p-3">/);
  assert.match(detailComponent, /grid gap-1 text-\[13px\] leading-6/);
  assert.match(detailComponent, /text-\[13px\] font-extrabold text-text-muted/);
  assert.doesNotMatch(detailComponent, /grid grid-cols-\[max-content_minmax\(0,1fr\)\]/);
  assert.doesNotMatch(detailComponent, /grid grid-cols-\[120px_minmax\(0,1fr\)\]/);
  assert.doesNotMatch(detailComponent, /grid grid-cols-\[148px_minmax\(0,1fr\)\]/);
  assert.match(detailComponent, /text-\[13px\] font-extrabold text-text-muted/);
  assert.doesNotMatch(detailComponent, /grid gap-1 text-\[13px\] leading-5/);
  assert.doesNotMatch(detailComponent, /sm:grid-cols-\[240px_minmax\(0,1fr\)\]/);
  assert.doesNotMatch(detailComponent, /grid grid-cols-\[240px_minmax\(0,1fr\)\] gap-3 text-sm leading-7/);
});

test("feedback detail lets review entry authors edit or delete their pending entries", () => {
  const detailPage = readFileSync(detailPageUrl, "utf8");
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const reviewWorkflowMockup = readFileSync(reviewWorkflowMockupUrl, "utf8");

  assert.match(detailPage, /currentUserId=\{user\.id\}/);
  assert.match(detailComponent, /updateFeedbackReviewEntryAction/);
  assert.match(detailComponent, /deleteFeedbackReviewEntryAction/);
  assert.match(detailComponent, /const isPendingOwnEntry = Boolean\(/);
  assert.match(detailComponent, /timelineEntries\.at\(-1\) === entry/);
  assert.match(detailComponent, /entry\.authorId === currentUserId/);
  assert.match(detailComponent, /name="entryId" type="hidden" value=\{entry\.id\}/);
  assert.match(detailComponent, /defaultValue=\{entry\.content\}/);
  assert.match(detailComponent, /피드백 수정/);
  assert.match(detailComponent, /피드백 삭제/);
  assert.match(detailComponent, /import \{ ArrowLeft, ArrowUp, ChevronDown, ChevronRight, ExternalLink, PencilLine, Trash2 \}/);
  assert.match(detailComponent, /<PendingEntryActions canManage=\{isPendingOwnEntry\} entry=\{entry\} \/>/);
  assert.doesNotMatch(detailComponent, /comments\.map\(\(comment\) =>/);
  assert.match(detailComponent, /\{canManage \? \(/);
  assert.match(detailComponent, /group\/comment relative -mx-1 rounded-md px-1 pt-1 transition-colors hover:bg-white\/60 focus-within:bg-white\/60 \$\{canManage \? "pb-8" : "pb-1"\}/);
  assert.match(detailComponent, /pointer-events-none absolute bottom-1 right-1 z-10 flex items-center justify-end gap-1 opacity-0 transition-opacity/);
  assert.match(detailComponent, /data-comment-actions/);
  assert.match(detailComponent, /group-hover\/comment:pointer-events-auto group-hover\/comment:opacity-100/);
  assert.match(detailComponent, /group-focus-within\/comment:pointer-events-auto group-focus-within\/comment:opacity-100/);
  assert.match(reviewWorkflowMockup, /\.b-log-message:hover,[\s\S]+\.b-log-message:focus-within/);
  assert.match(reviewWorkflowMockup, /\.b-log-message\s*{[\s\S]+position: relative;[\s\S]+display: grid;/);
  assert.match(reviewWorkflowMockup, /padding: 4px 6px 32px;/);
  assert.match(reviewWorkflowMockup, /\.b-log-actions\s*{[\s\S]+position: absolute;[\s\S]+right: 4px;[\s\S]+bottom: 4px;[\s\S]+display: flex;[\s\S]+opacity: 0;[\s\S]+pointer-events: none;/);
  assert.match(reviewWorkflowMockup, /opacity: 1;[\s\S]+pointer-events: auto;/);
  assert.doesNotMatch(reviewWorkflowMockup, /background: rgba\(255, 255, 255, 0\.96\);/);
  assert.doesNotMatch(reviewWorkflowMockup, /right: -32px;/);
  assert.match(reviewWorkflowMockup, /\.b-log-message:hover \.b-log-actions,[\s\S]+\.b-log-message:focus-within \.b-log-actions/);
  assert.match(detailComponent, /className="inline-flex size-\[26px\] cursor-pointer/);
  assert.match(detailComponent, /<PencilLine size=\{15\} strokeWidth=\{1\.8\} aria-hidden \/>/);
  assert.match(detailComponent, /<Trash2 size=\{15\} strokeWidth=\{1\.8\} aria-hidden \/>/);
  assert.doesNotMatch(detailComponent, /<Pencil size=\{14\} aria-hidden \/>/);
  assert.doesNotMatch(detailComponent, /border-t border-\[#dbe5ff\] pt-1\.5/);
  assert.doesNotMatch(reviewWorkflowMockup, /\.b-log-actions\s*{[^}]*border-top:/);
});

test("feedback review timeline merges consecutive user feedback entries from the same author", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");

  assert.match(detailComponent, /review\.entries\s*\n\s*\.filter\(\(entry\) => entry\.stage === stage \|\| \(stage === "REVIEW" && !entry\.stage\)\)/);
  assert.match(detailComponent, /return groupFeedbackReviewTimelineEntries\(sortedEntries\)/);
  assert.match(detailComponent, /function canMergeFeedbackReviewTimelineEntries/);
  assert.match(detailComponent, /left\.type === "USER_FEEDBACK"/);
  assert.match(detailComponent, /right\.type === "USER_FEEDBACK"/);
  assert.match(detailComponent, /<input name="stage" type="hidden" value=\{stage\} \/>/);
  assert.doesNotMatch(detailComponent, /groupFeedbackReviewTimelineComments/);
  assert.doesNotMatch(detailComponent, /review\.comments/);
  assert.doesNotMatch(detailComponent, /getFeedbackReviewCommentTimelineContent/);
  assert.match(detailComponent, /getFeedbackReviewEntryAuthorLabel\(entry, currentUserId\)/);
  assert.match(detailComponent, /entry\.authorNameSnapshot/);
});

test("feedback detail prevents empty scope document assignment and exposes candidate actions", () => {
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const scopeDocumentCombobox = readFileSync(scopeDocumentComboboxUrl, "utf8");
  const actionSource = readFileSync(new URL("../../server/actions/feedback.ts", import.meta.url), "utf8");

  assert.match(scopeDocumentCombobox, /name="scopeDocumentPath"[\s\S]+required/);
  assert.match(detailComponent, /getScopeDocumentCandidates/);
  assert.match(detailComponent, /후보 지정/);
  assert.match(detailComponent, /<input name="scopeDocumentPath" type="hidden" value=\{candidate\.path\} \/>/);
  assert.match(actionSource, /updateFeedbackReviewScopeSchema\.safeParse/);
  assert.match(actionSource, /scopeDocumentPath:\s*z\.string\(\)\.trim\(\)/);
});

test("feedback detail assigns scope documents with an editable combobox and title-file choices", () => {
  const detailPage = readFileSync(detailPageUrl, "utf8");
  const detailComponent = readFileSync(detailComponentUrl, "utf8");
  const scopeDocumentCombobox = readFileSync(scopeDocumentComboboxUrl, "utf8");
  const reviewsSource = readFileSync(new URL("../../server/feedback/reviews.ts", import.meta.url), "utf8");

  assert.match(detailPage, /listFeedbackReviewScopeDocuments/);
  assert.match(detailPage, /scopeDocuments=\{scopeDocuments\}/);
  assert.match(detailComponent, /scopeDocuments/);
  assert.match(detailComponent, /FeedbackScopeDocumentCombobox/);
  assert.match(detailComponent, /작성자 전달 문구/);
  assert.match(detailComponent, /피드백 작성자에게 최종으로 보여줄 내용을 입력하세요\./);
  assert.match(detailComponent, /aria-label="전달 문구 저장"/);
  assert.doesNotMatch(detailComponent, /승인 저장/);
  assert.doesNotMatch(detailComponent, />\s*승인\s*<\/button>/);
  assert.match(detailComponent, /ReviewScopeDocumentControl/);
  assert.match(detailComponent, /<details className="group grid gap-2">/);
  assert.match(detailComponent, /<summary[\s\S]+aria-label="기준 문서 다시 지정"[\s\S]+<code[\s\S]+<ChevronRight/);
  assert.match(detailComponent, /inline-flex size-6 shrink-0 items-center justify-center rounded-md text-text-muted/);
  assert.doesNotMatch(detailComponent, /inline-flex size-6 shrink-0 items-center justify-center rounded-md border/);
  assert.doesNotMatch(detailComponent, /inline-flex size-7 shrink-0 items-center justify-center rounded-md border/);
  assert.match(detailComponent, /group-open:rotate-90/);
  assert.doesNotMatch(detailComponent, /<span className="text-\[13px\] font-extrabold text-text-muted">기준 문서<\/span>/);
  assert.doesNotMatch(detailComponent, />\s*기준 문서 다시 지정\s*</);
  assert.match(detailComponent, /break-all font-mono text-\[13px\] font-bold text-text-primary/);
  assert.match(detailComponent, /<FeedbackScopeDocumentCombobox/);
  assert.doesNotMatch(detailComponent, /<span className="text-xs font-bold text-text-muted">기준 문서<\/span>/);
  assert.doesNotMatch(detailComponent, /md:grid-cols-\[minmax\(0,1\.2fr\)_minmax\(0,1fr\)\]/);
  assert.match(scopeDocumentCombobox, /"use client"/);
  assert.doesNotMatch(scopeDocumentCombobox, /<details/);
  assert.doesNotMatch(scopeDocumentCombobox, /<summary/);
  assert.match(scopeDocumentCombobox, /role="combobox"/);
  assert.match(scopeDocumentCombobox, /role="listbox"/);
  assert.match(scopeDocumentCombobox, /role="option"/);
  assert.match(scopeDocumentCombobox, /문서명 또는 파일명 입력/);
  assert.doesNotMatch(scopeDocumentCombobox, /현재 저장 경로/);
  assert.doesNotMatch(scopeDocumentCombobox, /현재 후보 목록에서 확인됨/);
  assert.doesNotMatch(scopeDocumentCombobox, /현재 후보 목록에서 찾을 수 없음/);
  assert.match(scopeDocumentCombobox, /bg-\[#eef3ff\]/);
  assert.match(scopeDocumentCombobox, /px-3/);
  assert.match(scopeDocumentCombobox, /text-accent/);
  assert.match(scopeDocumentCombobox, /hover:bg-accent-muted/);
  assert.match(scopeDocumentCombobox, />\s*선택\s*<\/button>/);
  assert.doesNotMatch(scopeDocumentCombobox, />\s*지정\s*<\/button>/);
  assert.match(scopeDocumentCombobox, /getDocumentLabel\(document\)/);
  assert.match(scopeDocumentCombobox, /`\$\{getDocumentLabel\(document\)\} \$\{document\.title\} \$\{document\.fileName\} \$\{document\.path\}`\.toLowerCase\(\)/);
  assert.match(scopeDocumentCombobox, /document\.title/);
  assert.match(scopeDocumentCombobox, /document\.fileName/);
  assert.match(scopeDocumentCombobox, /document\.path/);
  assert.match(scopeDocumentCombobox, /<code className="mt-0\.5 w-full truncate font-mono text-\[11px\] text-text-muted">\{document\.path\}<\/code>/);
  assert.match(scopeDocumentCombobox, /<input name="scopeDocumentPath" type="hidden" value=\{selectedPath\} \/>/);
  assert.match(scopeDocumentCombobox, /const isSubmittable = Boolean\(selectedPath\);/);
  assert.match(scopeDocumentCombobox, /disabled=\{!isSubmittable\}/);
  assert.match(scopeDocumentCombobox, /trimmedValue\.startsWith\("docs\/"\)/);
  assert.match(scopeDocumentCombobox, /기준 문서를 변경하면 현재 검토 내용 재확인이 필요합니다\./);
  assert.doesNotMatch(scopeDocumentCombobox, /선택될 경로:/);
  assert.match(scopeDocumentCombobox, /목록에서 문서를 선택하거나 docs\/ 경로를 직접 입력하세요\./);
  assert.doesNotMatch(detailComponent, /\{document\.title\} · \{document\.path\}/);
  assert.match(reviewsSource, /fileName:\s*path\.basename\(file\)/);
  assert.match(reviewsSource, /export async function listFeedbackReviewScopeDocuments/);
});

test("attachment route checks login before reading private local files", () => {
  const source = readFileSync(routeUrl, "utf8");

  assert.match(source, /getCurrentSession/);
  assert.match(source, /readFeedbackAttachmentFile/);
  assert.match(source, /NextResponse/);
  assert.doesNotMatch(source, /public\/feedback/);
});

test("attachment route returns not found when the local attachment file is missing", () => {
  const source = readFileSync(routeUrl, "utf8");
  const storageSource = readFileSync(new URL("../../server/feedback/storage.ts", import.meta.url), "utf8");

  assert.match(source, /isFeedbackAttachmentFileNotFound/);
  assert.match(source, /catch \(error\)/);
  assert.match(source, /첨부파일을 찾을 수 없습니다\./);
  assert.match(source, /status: 404/);
  assert.match(source, /new NextResponse\(new Uint8Array\(bytes\)/);
  assert.match(storageSource, /code === "ENOENT"/);
});

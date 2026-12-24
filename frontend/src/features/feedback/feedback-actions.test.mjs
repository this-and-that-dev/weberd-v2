import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const actionSourceUrl = new URL("../../server/actions/feedback.ts", import.meta.url);
const createSourceUrl = new URL("../../server/feedback/create-feedback.ts", import.meta.url);
const routeSourceUrl = new URL("../../app/api/feedback/route.ts", import.meta.url);
const storageSourceUrl = new URL("../../server/feedback/storage.ts", import.meta.url);
const reviewsSourceUrl = new URL("../../server/feedback/reviews.ts", import.meta.url);

test("feedback action requires user session and validates form with zod", () => {
  const source = readFileSync(actionSourceUrl, "utf8");

  assert.match(source, /"use server"/);
  assert.match(source, /requireUser\(/);
  assert.match(source, /z\.object\(/);
  assert.match(source, /createFeedbackAction/);
  assert.match(source, /updateFeedbackStatusAction/);
});

test("feedback submit route accepts multipart form data for guests without Server Action file serialization", () => {
  const actionSource = readFileSync(actionSourceUrl, "utf8");
  const createSource = readFileSync(createSourceUrl, "utf8");
  const routeSource = readFileSync(routeSourceUrl, "utf8");

  assert.match(createSource, /export async function createFeedback/);
  assert.match(actionSource, /createFeedback\(\{ formData, user \}\)/);
  assert.match(routeSource, /export async function POST/);
  assert.match(routeSource, /await request\.formData\(\)/);
  assert.match(routeSource, /getCurrentSession\(\)/);
  assert.match(routeSource, /createFeedback\(\{ formData, user: session\?\.user \?\? null \}\)/);
  assert.doesNotMatch(routeSource.slice(routeSource.indexOf("export async function POST")), /status: 401/);
  assert.match(createSource, /user:\s*FeedbackAuthor \| null/);
  assert.match(createSource, /authorId:\s*user\?\.id \?\? null/);
  assert.match(createSource, /authorNameSnapshot:\s*user\?\.name \?\? "비회원 사용자"/);
});

test("feedback panel posts attachments through the feedback API route", () => {
  const source = readFileSync(new URL("./feedback-panel.tsx", import.meta.url), "utf8");
  const createSource = readFileSync(createSourceUrl, "utf8");

  assert.match(source, /fetch\("\/api\/feedback"/);
  assert.match(source, /method: "POST"/);
  assert.match(source, /body: formData/);
  assert.match(source, /formData\.set\("pageTitle", document\.title\)/);
  assert.match(createSource, /pageTitle:\s*z\.string\(\)\.trim\(\)\.max\(200\)\.optional\(\)/);
  assert.match(createSource, /pageTitle:\s*optionalString\(parsed\.pageTitle\)/);
  assert.match(createSource, /tableId:\s*z\.string\(\)\.trim\(\)\.optional\(\)/);
  assert.match(createSource, /tableId:\s*optionalString\(parsed\.tableId\)/);
  assert.doesNotMatch(source, /createFeedbackAction\(formData\)/);
});

test("feedback storage uses private temporary to final file flow", () => {
  const source = readFileSync(storageSourceUrl, "utf8");

  assert.match(source, /FEEDBACK_UPLOAD_DIR/);
  assert.match(source, /tmp/);
  assert.match(source, /arrayBuffer: candidate\.arrayBuffer\.bind\(candidate\)/);
  assert.match(source, /commitStoredFeedbackFiles/);
  assert.match(source, /cleanupStoredFeedbackFiles/);
  assert.doesNotMatch(source, /public\/feedback/);
});

test("feedback review actions enforce permissions and create rerun rounds without overwriting history", () => {
  const actionSource = readFileSync(actionSourceUrl, "utf8");
  const reviewsSource = readFileSync(reviewsSourceUrl, "utf8");

  assert.match(actionSource, /createFeedbackReviewAction/);
  assert.match(actionSource, /reviewInstruction/);
  assert.match(actionSource, /addFeedbackReviewEntryAction/);
  assert.match(actionSource, /const parsed = addFeedbackReviewEntrySchema\.safeParse\(Object\.fromEntries\(formData\.entries\(\)\)\);/);
  assert.match(actionSource, /if \(!parsed\.success\) \{[\s\S]*return;[\s\S]*\}/);
  assert.match(actionSource, /stage:\s*z\.enum\(\["REVIEW", "PROGRESS_TEST", "APPLY"\]\)\.default\("REVIEW"\)/);
  assert.match(actionSource, /authorName:\s*user\.name/);
  assert.match(actionSource, /stage:\s*parsed\.data\.stage/);
  assert.match(actionSource, /deleteFeedbackReviewEntryAction/);
  assert.match(actionSource, /updateFeedbackReviewEntryAction/);
  assert.match(actionSource, /deletePendingFeedbackReviewAction/);
  assert.match(actionSource, /completeFeedbackReviewStageAction/);
  assert.match(actionSource, /updateFeedbackReviewScopeAction/);
  assert.match(actionSource, /updateFeedbackReviewApprovalAction/);
  assert.match(reviewsSource, /requireFeedbackReviewPermission/);
  assert.match(reviewsSource, /canRequestReview/);
  assert.match(reviewsSource, /canApproveReviewResult/);
  assert.match(reviewsSource, /createNextFeedbackReviewRound/);
  assert.match(reviewsSource, /deleteFeedbackReviewEntry/);
  assert.match(reviewsSource, /updateFeedbackReviewEntry/);
  assert.match(reviewsSource, /createFeedbackReviewEntry/);
  assert.match(reviewsSource, /type:\s*"USER_FEEDBACK"/);
  assert.doesNotMatch(reviewsSource, /feedbackReviewComment/);
  assert.doesNotMatch(reviewsSource, /sourceCommentId/);
  assert.match(reviewsSource, /authorId:\s*userId/);
  assert.match(reviewsSource, /authorKind:\s*"USER"/);
  assert.match(reviewsSource, /authorNameSnapshot:\s*authorName/);
  assert.match(reviewsSource, /stage,\s*$/m);
  assert.match(reviewsSource, /stage:\s*"REVIEW" \| "PROGRESS_TEST" \| "APPLY"/);
  assert.match(reviewsSource, /assertFeedbackReviewEntryHasNoLaterOtherAuthor/);
  assert.match(reviewsSource, /authorId:\s*{\s*not:\s*entry\.authorId/);
  assert.match(reviewsSource, /답변 또는 후속 기록이 남은 피드백은 삭제할 수 없습니다/);
  assert.match(reviewsSource, /답변 또는 후속 기록이 남은 피드백은 수정할 수 없습니다/);
  assert.match(reviewsSource, /deletePendingFeedbackReview/);
  assert.match(reviewsSource, /completeFeedbackReviewStage/);
  assert.match(reviewsSource, /FeedbackReviewStatus\.REVIEWED/);
  assert.match(actionSource, /completionIntent:\s*z\.enum\(\["NO_CHANGE", "PROGRESS", "PROGRESS_DONE"\]\)/);
  assert.match(reviewsSource, /completionIntent:\s*"NO_CHANGE" \| "PROGRESS" \| "PROGRESS_DONE"/);
  assert.match(reviewsSource, /FeedbackReviewStatus\.CODE_UPDATED/);
  assert.match(reviewsSource, /progressCompletedAt:\s*completionIntent === "PROGRESS_DONE" \? now : null/);
  assert.match(reviewsSource, /type:\s*"STAGE_TRANSITION"/);
  assert.match(reviewsSource, /stage:\s*completionIntent === "PROGRESS_DONE" \? "PROGRESS_TEST" : "REVIEW"/);
  assert.match(reviewsSource, /completionIntent,/);
  assert.match(reviewsSource, /FEEDBACK_REVIEW_NO_CHANGE_MARKER/);
  assert.match(reviewsSource, /REQUESTED[\s\S]*NEEDS_SCOPE_DOCUMENT/);
  assert.match(reviewsSource, /createFeedbackReviewRequestSummary/);
  assert.match(reviewsSource, /검토 요청 내용/);
  assert.match(reviewsSource, /검토 지시/);
  assert.match(reviewsSource, /locationDescription/);
  assert.match(reviewsSource, /expectedBehavior/);
  assert.match(reviewsSource, /feedbackReview\.aggregate\(\{[\s\S]*_max:\s*{\s*round:\s*true/);
  assert.match(reviewsSource, /reviewedAt:\s*true/);
  assert.match(reviewsSource, /prisma\.\$transaction/);
  assert.match(reviewsSource, /feedback\.status === FeedbackStatus\.NEW/);
  assert.match(reviewsSource, /status:\s*FeedbackStatus\.REVIEWING/);
  assert.match(reviewsSource, /reviewedAt:\s*feedback\.reviewedAt \?\? now/);
  assert.match(reviewsSource, /prepareFeedbackReviewScope\(review\.id\)/);
  assert.doesNotMatch(reviewsSource, /branchName:\s*`feedback\/\$\{feedbackId\}-r\$\{round\}`/);
});

test("feedback review cli helpers keep one worker per review round and stop when scope is ambiguous", () => {
  const reviewsSource = readFileSync(reviewsSourceUrl, "utf8");

  assert.match(reviewsSource, /acquireFeedbackReviewLock/);
  assert.match(reviewsSource, /releaseFeedbackReviewLock/);
  assert.match(reviewsSource, /lockExpiresAt:\s*{\s*lt:\s*now/);
  assert.match(reviewsSource, /resolveFeedbackReviewScopeDocument/);
  assert.match(reviewsSource, /listFeedbackReviewsReadyForAutoReview/);
  assert.match(reviewsSource, /listFeedbackReviewsNeedingScopeDocument/);
  assert.match(reviewsSource, /scopeDocumentCandidates/);
  assert.match(reviewsSource, /NEEDS_SCOPE_DOCUMENT/);
  assert.match(reviewsSource, /scopeDocumentPath:\s*{\s*not:\s*null/);
  assert.match(reviewsSource, /docs\//);
});

test("feedback review scope assignment records unreadable documents instead of throwing a form error", () => {
  const reviewsSource = readFileSync(reviewsSourceUrl, "utf8");

  assert.match(reviewsSource, /tryReadScopeDocument/);
  assert.match(reviewsSource, /readable:\s*false/);
  assert.match(reviewsSource, /기준 기획 문서 경로는 지정됐지만 파일을 읽을 수 없습니다/);
});

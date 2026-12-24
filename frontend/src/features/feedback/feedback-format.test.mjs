import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatFeedbackReviewValue, formatFeedbackTimelineDate, formatUserAgentSummary } from "./feedback-format.ts";

const formatSource = readFileSync(new URL("./feedback-format.ts", import.meta.url), "utf8");
const listSource = readFileSync(new URL("./feedback-list.tsx", import.meta.url), "utf8");
const detailSource = readFileSync(new URL("./feedback-detail.tsx", import.meta.url), "utf8");
const panelSource = readFileSync(new URL("./feedback-panel.tsx", import.meta.url), "utf8");
const routeSource = readFileSync(new URL("../../app/api/feedback/route.ts", import.meta.url), "utf8");
const severityIconSource = readFileSync(new URL("./feedback-severity-icon.tsx", import.meta.url), "utf8");

test("feedback severity presentation includes labels and lucide icon mapping", () => {
  assert.match(formatSource, /feedbackSeverityLabels/);
  assert.match(formatSource, /feedbackSeverityIconNames/);
  assert.match(formatSource, /LOW:\s*"Circle"/);
  assert.match(formatSource, /MEDIUM:\s*"CircleAlert"/);
  assert.match(formatSource, /HIGH:\s*"TriangleAlert"/);
  assert.match(formatSource, /URGENT:\s*"Siren"/);
  assert.match(formatSource, /feedbackTypeIconNames/);
  assert.match(formatSource, /BUG:\s*"Bug"/);
  assert.match(formatSource, /FEATURE_REQUEST:\s*"Lightbulb"/);
  assert.match(formatSource, /OTHER:\s*"MessageSquare"/);
});

test("feedback surfaces render severity with an icon", () => {
  assert.match(panelSource, /FeedbackSeverityIcon/);
  assert.match(severityIconSource, /FeedbackSeverityIcon/);
  assert.match(severityIconSource, /FeedbackSeverityBadge/);
  assert.match(listSource, /FeedbackSeverityBadge/);
  assert.match(detailSource, /FeedbackSeverityBadge/);
  assert.match(listSource, /FeedbackTypeBadge/);
  assert.match(detailSource, /FeedbackTypeBadge/);
});

test("feedback severity icons use severity-only color classes", () => {
  assert.match(severityIconSource, /severityIconClassNameBySeverity/);
  assert.match(severityIconSource, /LOW:\s*"text-slate-500"/);
  assert.match(severityIconSource, /MEDIUM:\s*"text-blue-600"/);
  assert.match(severityIconSource, /HIGH:\s*"text-orange-600"/);
  assert.match(severityIconSource, /URGENT:\s*"text-red-600"/);
  assert.match(severityIconSource, /className=\{severityIconClassNameBySeverity\[severity\]\}/);
});

test("feedback list separates reporter, collected time, and attachment count", () => {
  assert.match(listSource, /버그와 개선 요청을 제보받고, 접수부터 처리까지의 진행 상황을 관리하는 공간입니다\./);
  assert.match(listSource, /label="제보자"/);
  assert.match(listSource, /label="수집일시"/);
  assert.match(listSource, /label="첨부 파일 수"/);
  assert.match(listSource, /lg:grid-cols-\[116px_minmax\(220px,1fr\)_92px_110px_72px_96px_150px\]/);
  assert.match(listSource, />유형</);
  assert.match(listSource, />제목</);
  assert.match(listSource, />상태</);
  assert.match(listSource, />심각도</);
  assert.match(listSource, />첨부</);
  assert.match(listSource, />상태<\/span>[\s\S]+>심각도<\/span>[\s\S]+>첨부<\/span>[\s\S]+>제보자<\/span>[\s\S]+>수집일시<\/span>/);
  assert.match(listSource, /feedbackStatusLabels\[item\.status\][\s\S]+FeedbackSeverityBadge[\s\S]+label="첨부 파일 수"[\s\S]+label="제보자"[\s\S]+label="수집일시"/);
  assert.match(listSource, /hidden border-b border-border-subtle bg-surface-muted\/50 px-4 py-2 text-xs font-semibold text-text-muted lg:grid/);
  assert.match(listSource, /px-4 py-3/);
  assert.match(listSource, /<FeedbackTypeBadge type=\{item\.type\} \/>/);
  assert.match(listSource, /<FeedbackSeverityBadge severity=\{item\.severity\} \/>/);
  assert.doesNotMatch(listSource, /mt-2 flex flex-wrap gap-x-3 gap-y-1/);
  assert.doesNotMatch(listSource, /<dl/);
  assert.doesNotMatch(listSource, /rounded-md border border-border-subtle bg-surface-muted\/50 p-3/);
  assert.doesNotMatch(listSource, /authorNameSnapshot\} · \{formatFeedbackDate\(item\.createdAt\)\}/);
});

test("feedback list filters are ordered by type, severity, then status", () => {
  assert.match(
    listSource,
    /name="type"[\s\S]+name="severity"[\s\S]+name="status"/,
  );
});

test("feedback list searches dynamically without a page navigation", () => {
  assert.match(listSource, /"use client"/);
  assert.match(listSource, /event\.preventDefault\(\)/);
  assert.match(listSource, /fetch\(`\/api\/feedback\?\$\{params\.toString\(\)\}`/);
  assert.match(listSource, /history\.replaceState/);
  assert.match(routeSource, /export async function GET\(request: Request\)/);
  assert.match(routeSource, /listFeedbackItems/);
  assert.match(routeSource, /NextResponse\.json\(\{ items/);
});

test("feedback panel severity selector renders icon options instead of a native select", () => {
  assert.match(panelSource, /selectedSeverityOption/);
  assert.match(panelSource, /SelectedSeverityIcon/);
  assert.match(panelSource, /name="severity" type="hidden"/);
  assert.match(panelSource, /role="option"/);
  assert.doesNotMatch(panelSource, /<select[^>]+name="severity"/);
});

test("feedback user agent summary extracts browser, operating system, and device type", () => {
  assert.deepEqual(
    formatUserAgentSummary(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    ),
    {
      browser: "Chrome 125",
      deviceType: "데스크톱",
      operatingSystem: "macOS 14.5",
      summary: "Chrome 125 · macOS 14.5 · 데스크톱",
    },
  );

  assert.deepEqual(
    formatUserAgentSummary(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
    ),
    {
      browser: "Safari 17.5",
      deviceType: "모바일",
      operatingSystem: "iOS 17.5",
      summary: "Safari 17.5 · iOS 17.5 · 모바일",
    },
  );
});

test("feedback review values omit duplicated field labels from stored text", () => {
  assert.equal(
    formatFeedbackReviewValue("기획서 기준 불일치: 현재 DDL 복사 실패 안내가 없습니다.", "기획서 기준 불일치"),
    "현재 DDL 복사 실패 안내가 없습니다.",
  );
  assert.equal(
    formatFeedbackReviewValue("수정 방향\n클립보드 실패 상태와 수동 복사 fallback을 추가합니다.", "수정 방향/결과"),
    "클립보드 실패 상태와 수동 복사 fallback을 추가합니다.",
  );
  assert.equal(
    formatFeedbackReviewValue("수정 방향/결과 - 테스트 기준을 보완했습니다.", "수정 방향/결과"),
    "테스트 기준을 보완했습니다.",
  );
  assert.equal(
    formatFeedbackReviewValue(
      "수정 방향: 클립보드 실패 상태와 수동 복사 fallback을 추가합니다.\n진행 기준 요약: DDL 복사 기능 범위로 제한합니다.",
      "수정 방향/결과",
    ),
    "클립보드 실패 상태와 수동 복사 fallback을 추가합니다.",
  );
  assert.equal(
    formatFeedbackReviewValue(
      "수정 방향\n클립보드 실패 상태를 표시합니다.\n진행 기준 요약\n성공/실패 상태 문구를 테스트 기준으로 확인합니다.",
      "수정 방향/결과",
    ),
    "클립보드 실패 상태를 표시합니다.",
  );
  assert.equal(
    formatFeedbackReviewValue(
      "DDL 파서에 COMMENT 구문을 반영합니다. 진행 기준 요약: DDL 가져오기 파싱과 DDL 직접 입력 UI 범위만 처리합니다.",
      "수정 방향/결과",
    ),
    "DDL 파서에 COMMENT 구문을 반영합니다.",
  );
  assert.equal(
    formatFeedbackReviewValue(
      "기준 문서: docs/planning/features/feedback-review.md\n기획서 기준 불일치: 검토 본문에 기준 문서가 섞여 표시됩니다.",
      "기획서 기준 불일치",
    ),
    "검토 본문에 기준 문서가 섞여 표시됩니다.",
  );
  assert.equal(formatFeedbackReviewValue("불일치 없음", "기획서 기준 불일치"), "불일치 없음");
  assert.equal(formatFeedbackReviewValue(null, "수정 방향/결과"), null);
});

test("feedback review timeline dates use compact labels", () => {
  assert.equal(formatFeedbackTimelineDate("2026-06-06T06:56:00.000Z", "2026-06-06T08:00:00.000Z"), "오후 3:56");
  assert.equal(formatFeedbackTimelineDate("2026-06-05T07:12:00.000Z", "2026-06-06T08:00:00.000Z"), "어제 오후 4:12");
  assert.equal(formatFeedbackTimelineDate("2026-06-03T07:31:00.000Z", "2026-06-06T08:00:00.000Z"), "6. 3. 오후 4:31");
  assert.equal(formatFeedbackTimelineDate("2025-12-31T15:10:00.000Z", "2026-06-06T08:00:00.000Z"), "1. 1. 오전 12:10");
});

test("feedback detail shows only one environment row and keeps raw user agent under it", () => {
  assert.match(formatSource, /formatUserAgentSummary/);
  assert.match(detailSource, /const userAgentSummary = formatUserAgentSummary\(feedback\.userAgent\)/);
  assert.match(detailSource, /EnvironmentInfoRow value=\{userAgentSummary\.summary\} userAgent=\{feedback\.userAgent\}/);
  assert.match(detailSource, /User-Agent 보기/);
  assert.doesNotMatch(detailSource, /원본 User-Agent 보기/);
  assert.doesNotMatch(detailSource, /InfoRow label="User-Agent" value=\{feedback\.userAgent\}/);
  assert.doesNotMatch(detailSource, /InfoRow label="브라우저" value=\{userAgentSummary\.browser\}/);
  assert.doesNotMatch(detailSource, /InfoRow label="운영체제" value=\{userAgentSummary\.operatingSystem\}/);
  assert.doesNotMatch(detailSource, /InfoRow label="기기" value=\{userAgentSummary\.deviceType\}/);
  assert.doesNotMatch(detailSource, /<RawUserAgentInfoRow/);
});

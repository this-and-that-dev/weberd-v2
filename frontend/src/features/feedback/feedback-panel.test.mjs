import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const appShellSource = readFileSync(new URL("../../components/layout/app-shell.tsx", import.meta.url), "utf8");
const panelSourceUrl = new URL("./feedback-panel.tsx", import.meta.url);
const sharedProjectPageSource = readFileSync(new URL("../../app/share/[shareToken]/page.tsx", import.meta.url), "utf8");

test("app shell exposes feedback from the fixed header and links the feedback list under updates", () => {
  assert.equal(appShellSource.includes("피드백 보내기"), true);
  assert.equal(appShellSource.includes("<FeedbackPanel"), true);
  assert.match(appShellSource, /aria-label="피드백 보내기"/);
  assert.match(appShellSource, /setIsFeedbackOpen\(true\)/);
  assert.match(
    appShellSource,
    /href="\/updates"[\s\S]*?<Megaphone size=\{15\} aria-hidden \/>[\s\S]*?업데이트[\s\S]*?href="\/feedback"[\s\S]*?<MessageSquare size=\{15\} aria-hidden \/>[\s\S]*?피드백/,
  );
});

test("shared link pages keep the always-visible feedback entry even without a user menu", () => {
  assert.match(sharedProjectPageSource, /showUserMenu=\{false\}/);
  assert.match(appShellSource, /showUserMenu \? \(/);
  assert.match(appShellSource, /<FeedbackPanel[\s\S]+isOpen=\{isFeedbackOpen\}/);
});

test("app shell closes feedback when other project side layers open", () => {
  assert.match(appShellSource, /openProjectShareEventName/);
  assert.match(appShellSource, /setIsFeedbackOpen\(false\)/);
  assert.match(appShellSource, /window\.addEventListener\(openProjectShareEventName, closeFeedbackForProjectShare\)/);
  assert.match(appShellSource, /window\.removeEventListener\(openProjectShareEventName, closeFeedbackForProjectShare\)/);
  assert.match(appShellSource, /closeProjectShareLayer\(\)/);
});

test("feedback panel captures current browser context and alpha notice", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /window\.location\.href/);
  assert.match(source, /navigator\.userAgent/);
  assert.match(source, /getFeedbackDefaultLocation\(pathname\)/);
  assert.match(source, /getFeedbackContextFromUrl\(pathname, searchParams\.toString\(\)\)/);
  assert.match(source, /알파 버전/);
  assert.match(source, /민감한 화면 캡처/);
  assert.match(source, /fetch\("\/api\/feedback"/);
});

test("project workspace publishes selected folder and diagram feedback context", () => {
  const workspaceSource = readFileSync(new URL("../projects/project-workspace-client.tsx", import.meta.url), "utf8");
  const projectPageSource = readFileSync(new URL("../../app/projects/[projectId]/page.tsx", import.meta.url), "utf8");
  const panelSource = readFileSync(panelSourceUrl, "utf8");

  assert.match(appShellSource, /feedbackContext/);
  assert.match(appShellSource, /weberd:feedback-context/);
  assert.match(appShellSource, /<FeedbackPanel[\s\S]+context=\{currentFeedbackContext\}/);
  assert.match(workspaceSource, /window\.dispatchEvent\([\s\S]+weberd:feedback-context/);
  assert.match(workspaceSource, /diagramId: activeDiagram\?\.id \?\? null/);
  assert.match(workspaceSource, /folderId: selectedFolder\?\.id \?\? null/);
  assert.match(workspaceSource, /tableId: selection\.tableId \?\? selectedTable\?\.id \?\? null/);
  assert.match(workspaceSource, /\[activeDiagram\?\.id, projectId, selectedFolder\?\.id, selectedTable\?\.id, selection\.tableId\]/);
  assert.match(projectPageSource, /feedbackContext=\{initialFeedbackContext\}/);
  assert.match(panelSource, /<input name="tableId" type="hidden" value=\{feedbackContext\.tableId \?\? ""\} \/>/);
});

test("feedback panel submit button is labeled submit", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.equal(source.includes("제출하기"), true);
  assert.equal(source.includes("제보 접수"), false);
});

test("feedback panel prefills manual location from recognizable page context", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /defaultFeedbackLocation/);
  assert.match(source, /defaultValue=\{defaultFeedbackLocation \?\? ""\}/);
  assert.match(source, /name="locationDescription"/);
});

test("feedback panel matches project side layer positioning below the fixed header", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /fixed inset-x-0 bottom-0 top-14 z-40 bg-slate-950\/10 backdrop-blur-\[1px\]/);
  assert.match(source, /ml-auto flex h-full w-\[32rem\] max-w-\[calc\(100vw-1rem\)\] flex-col border-l border-border-subtle bg-surface text-sm shadow-xl/);
  assert.match(source, /<h2 className="inline-flex min-w-0 items-center gap-2 truncate text-lg font-bold text-text-primary">/);
  assert.doesNotMatch(source, />\s*피드백\s*<\/p>/);
  assert.doesNotMatch(source, /<p className="mt-1 truncate text-xs text-text-muted">\{routeLabel\}<\/p>/);
  assert.doesNotMatch(source, /fixed inset-0 z-50 flex justify-end bg-black\/20/);
});

test("feedback panel keeps drafts open when clicking outside the panel", () => {
  const source = readFileSync(panelSourceUrl, "utf8");
  const backdropStart = source.indexOf(
    'className="fixed inset-x-0 bottom-0 top-14 z-40 bg-slate-950/10 backdrop-blur-[1px] motion-safe:animate-[weberd-history-backdrop_160ms_ease-out]"',
  );
  const asideStart = source.indexOf("<aside", backdropStart);
  const backdropOpeningTag = source.slice(backdropStart, asideStart);

  assert.notEqual(backdropStart, -1);
  assert.notEqual(asideStart, -1);
  assert.doesNotMatch(backdropOpeningTag, /onClick=\{closePanel\}/);
  assert.match(source, /aria-label="닫기"[\s\S]+onClick=\{closePanel\}/);
});

test("feedback panel guides each text input with concrete placeholders", () => {
  const source = readFileSync(panelSourceUrl, "utf8");
  const placeholders = [
    'placeholder="예: 오른쪽 테이블 상세 패널에서 저장 버튼을 눌렀을 때"',
    'placeholder="예: 컬럼 타입 변경 시 저장 실패가 발생합니다"',
    'placeholder="예: 프로젝트를 열고 users 테이블의 email 컬럼 타입을 변경한 뒤 저장 버튼을 눌렀더니 저장 실패 메시지가 표시됩니다. 어떤 순서로 발생했는지와 실제 결과를 함께 적어주세요."',
    'placeholder="예: 컬럼 타입이 저장되고 새로고침 후에도 유지되어야 합니다."',
  ];

  for (const placeholder of placeholders) {
    assert.equal(source.includes(placeholder), true);
  }
  assert.equal(source.includes("ERD 편집기"), false);
  assert.equal(source.includes('Field label="재현 절차"'), false);
  assert.equal(source.includes('name="reproductionSteps"'), false);
  assert.equal(source.includes('<span className="block">자세한 요청과 설명을 적어주셔야 정확한 피드백이 가능합니다.</span>'), false);
});

test("feedback panel shows feedback type icons inside a select-like dropdown", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /Bug/);
  assert.match(source, /Lightbulb/);
  assert.match(source, /MessageSquare/);
  assert.match(source, /typeOptions\.map/);
  assert.match(source, /const Icon = option\.icon/);
  assert.match(source, /aria-haspopup="listbox"/);
  assert.match(source, /role="listbox"/);
  assert.match(source, /name="type"/);
  assert.doesNotMatch(source, /type="radio"/);
});

test("feedback panel closes type and severity menus when clicking outside the dropdowns", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /useEffect/);
  assert.match(source, /typeMenuRef/);
  assert.match(source, /severityMenuRef/);
  assert.match(source, /document\.addEventListener\("mousedown", handleOutsideDropdownClick\)/);
  assert.match(source, /document\.removeEventListener\("mousedown", handleOutsideDropdownClick\)/);
  assert.match(source, /setIsTypeMenuOpen\(false\)/);
  assert.match(source, /setIsSeverityMenuOpen\(false\)/);
});

test("feedback panel groups type and severity in a two-column classification row", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /<span className="mb-1 block text-sm font-semibold text-text-primary">분류<\/span>/);
  assert.match(source, /grid gap-3 sm:grid-cols-2/);
  assert.match(source, /<span className="mb-1 block text-xs font-semibold text-text-secondary">유형<\/span>/);
  assert.match(source, /<span className="mb-1 block text-xs font-semibold text-text-secondary">심각도<\/span>/);
  assert.match(source, /name="type"/);
  assert.match(source, /name="severity"/);
  assert.doesNotMatch(source, /<Field label="심각도">/);
});

test("feedback panel orders fields by classification, location, title, content, expectation", () => {
  const source = readFileSync(panelSourceUrl, "utf8");
  const fieldOrder = [
    ">분류</span>",
    'Field label="오류/요청 위치"',
    'Field label="제목"',
    'Field label="내용"',
    'Field label="기대 동작"',
  ];
  const indexes = fieldOrder.map((text) => source.indexOf(text));

  assert.equal(indexes.every((index) => index > -1), true);
  assert.deepEqual(indexes, indexes.toSorted((a, b) => a - b));
});

test("feedback panel hides response request control for now", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.equal(source.includes("회신 필요"), false);
  assert.equal(source.includes('name="needsResponse"'), false);
});

test("feedback panel makes image attachment look clickable", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /ImagePlus/);
  assert.match(source, /이미지 선택/);
  assert.match(source, /border-dashed/);
  assert.match(source, /grid-cols-\[auto_minmax\(0,1fr\)_auto\]/);
  assert.match(source, /최대 5개 · 파일당 10MB · 전체 30MB/);
  assert.doesNotMatch(source, /px-3 py-4 text-center/);
  assert.match(source, /sr-only/);
  assert.match(source, /accept="image\/png,image\/jpeg,image\/webp,image\/gif"/);
});

test("feedback panel shows selected image attachments before submit", () => {
  const source = readFileSync(panelSourceUrl, "utf8");
  const deleteButtonStart = source.indexOf('aria-label={`${file.name} 첨부 삭제`}');
  const deleteButtonEnd = source.indexOf("</button>", deleteButtonStart);
  const deleteButtonSource = source.slice(deleteButtonStart, deleteButtonEnd);

  assert.match(source, /selectedFiles/);
  assert.match(source, /selectedAttachmentFiles/);
  assert.match(source, /handleAttachmentChange/);
  assert.match(source, /첨부 이미지 \$\{selectedFiles\.length\}개 선택됨/);
  assert.match(source, /formatFileSize\(file\.size\)/);
  assert.match(source, /선택한 이미지 없음/);
  assert.match(source, /removeSelectedAttachment/);
  assert.notEqual(deleteButtonStart, -1);
  assert.notEqual(deleteButtonEnd, -1);
  assert.match(deleteButtonSource, /event\.preventDefault\(\)/);
  assert.match(deleteButtonSource, /event\.stopPropagation\(\)/);
  assert.match(deleteButtonSource, /removeSelectedAttachment\(index\)/);
  assert.doesNotMatch(source, /clearSelectedAttachments/);
  assert.doesNotMatch(source, />\s*다시 선택\s*</);
  assert.doesNotMatch(source, />\s*전체 해제\s*</);
});

test("feedback panel does not let failed submits reset the form", () => {
  const source = readFileSync(panelSourceUrl, "utf8");

  assert.match(source, /onSubmit=\{submit\}/);
  assert.match(source, /event\.preventDefault\(\)/);
  assert.match(source, /new FormData\(event\.currentTarget\)/);
  assert.doesNotMatch(source, /<form action=\{submit\}/);
});

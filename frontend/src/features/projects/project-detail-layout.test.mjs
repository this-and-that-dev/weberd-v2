import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const projectDetailPageSource = readFileSync(
  new URL("../../app/projects/[projectId]/page.tsx", import.meta.url),
  "utf8",
);
const projectDetailLoadingSource = readFileSync(
  new URL("../../app/projects/[projectId]/loading.tsx", import.meta.url),
  "utf8",
);

test("project detail page keeps a tighter gap below the fixed header", () => {
  assert.equal(projectDetailPageSource.includes('className="min-h-0 overflow-auto p-2"'), true);
  assert.equal(projectDetailPageSource.includes('className="min-h-0 overflow-auto px-4 pb-4 pt-2"'), false);
  assert.equal(projectDetailPageSource.includes('className="min-h-0 overflow-auto p-4"'), false);
});

test("project detail loading uses the same responsive shell as the loaded workspace", () => {
  assert.equal(projectDetailLoadingSource.includes("flex h-full min-h-0 min-w-0 flex-col"), true);
  assert.equal(projectDetailLoadingSource.includes('className="flex min-h-screen flex-col bg-background pt-14 text-text-primary"'), true);
  assert.equal(projectDetailLoadingSource.includes('className="flex min-h-screen flex-col bg-background text-text-primary"'), false);
  assert.equal(projectDetailLoadingSource.includes('className="min-h-0 overflow-auto p-2"'), true);
  assert.equal(projectDetailLoadingSource.includes('className="min-h-screen pt-14"'), false);
  assert.equal(projectDetailLoadingSource.includes("lg:grid lg:min-w-[1040px]"), true);
  assert.equal(projectDetailLoadingSource.includes('style={{ gridTemplateColumns: "minmax(220px, 260px) minmax(0, 1fr)" }}'), true);
  assert.equal(projectDetailLoadingSource.includes("lg:grid-cols-[288px_1fr]"), false);
  assert.equal(projectDetailLoadingSource.includes('aria-label="업무 폴더 탐색 패널"'), true);
  assert.equal(projectDetailLoadingSource.includes("relative min-h-0 min-w-0 flex-col border-border-subtle hidden lg:flex lg:max-h-none lg:border-r"), true);
  assert.equal(projectDetailLoadingSource.includes("hidden border-border-subtle lg:relative lg:block lg:border-r"), false);
  assert.equal(projectDetailLoadingSource.includes("absolute right-[-4px] top-6 z-20"), true);
  assert.equal(projectDetailLoadingSource.includes("h-12 w-6"), true);
  assert.equal(projectDetailLoadingSource.includes("rounded-r-lg rounded-l-sm"), true);
  assert.equal(projectDetailLoadingSource.includes("border-l-0"), true);
  assert.equal(projectDetailLoadingSource.includes("bg-surface/45"), true);
  assert.equal(projectDetailLoadingSource.includes("backdrop-blur-sm"), true);
  assert.equal(projectDetailLoadingSource.includes("shadow-[inset_0_1px_0_rgb(255_255_255_/_0.45),0_1px_2px_rgb(15_23_42_/_0.16)]"), true);
  assert.equal(projectDetailLoadingSource.includes("shadow-[inset_1px_1px_0_rgb(255_255_255_/_0.45),0_1px_2px_rgb(15_23_42_/_0.16)]"), false);
  assert.equal(projectDetailLoadingSource.includes("before:text-[15px]"), true);
  assert.equal(projectDetailLoadingSource.includes("fixed inset-x-0 top-0 z-30 flex h-14 shrink-0 items-center gap-1"), true);
  assert.equal(projectDetailLoadingSource.includes("flex min-w-0 flex-1 items-center gap-1 sm:gap-2"), true);
  assert.equal(projectDetailLoadingSource.includes("hidden size-9 shrink-0 items-center justify-center rounded-md border-0 text-text-secondary hover:bg-surface-muted lg:inline-flex"), true);
  assert.equal(projectDetailLoadingSource.includes("ml-auto inline-flex size-9 shrink-0 items-center justify-center rounded-md text-text-secondary lg:hidden"), false);
  assert.equal(projectDetailLoadingSource.includes("inline-flex min-w-0 shrink-0 items-center gap-0.5 lg:hidden"), false);
  assert.equal(projectDetailLoadingSource.includes("grid h-9 max-w-[38vw] shrink-0 grid-cols-[auto_minmax(0,1fr)_auto]"), false);
  assert.equal(projectDetailLoadingSource.includes("grid h-12 w-full min-w-0 cursor-default list-none grid-cols-[minmax(0,1fr)_auto]"), true);
  assert.equal(projectDetailLoadingSource.includes("ml-auto inline-flex shrink-0 items-center gap-0.5 sm:gap-1"), true);
  assert.equal(projectDetailLoadingSource.includes('className="border-b border-border-subtle p-3"'), true);
  assert.equal(projectDetailLoadingSource.includes('className="mr-6 grid min-w-0 flex-1 grid-cols-2 gap-2"'), true);
  assert.equal(projectDetailLoadingSource.includes('className="mt-2 mr-6 flex h-8 w-auto'), true);
  assert.equal(projectDetailLoadingSource.includes('className="divide-y divide-border-subtle pb-6"'), true);
  assert.equal(projectDetailLoadingSource.includes("Array.from({ length: 5 })"), true);
  assert.equal(projectDetailLoadingSource.includes("<FolderClosed size={16}"), true);
  assert.equal(projectDetailLoadingSource.includes("<Table2 size={15}"), true);
  assert.equal(projectDetailLoadingSource.includes('className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-3 py-3"'), true);
  assert.equal(projectDetailLoadingSource.includes('className="mx-3 rounded-md border border-border-subtle bg-surface"'), false);
  assert.equal(projectDetailLoadingSource.includes('className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2"'), false);
  assert.equal(projectDetailLoadingSource.includes("PanelLeftClose"), false);
  assert.equal(projectDetailLoadingSource.includes('aria-label="업무와 테이블 선택"'), false);
  assert.equal(projectDetailLoadingSource.includes('aria-label="업무 선택 열기"'), true);
  assert.equal(projectDetailLoadingSource.includes("FolderTree"), true);
  assert.equal(projectDetailLoadingSource.includes("<FolderTree size={16} aria-hidden />"), true);
  assert.equal(projectDetailLoadingSource.includes("grid-cols-4"), true);
  assert.equal(projectDetailLoadingSource.includes('aria-label="대시보드로"'), true);
  assert.equal(projectDetailLoadingSource.includes("fixed inset-x-2 bottom-[max(0.25rem,env(safe-area-inset-bottom))] z-40"), true);
  assert.equal(projectDetailLoadingSource.includes("pb-[max(0.25rem,env(safe-area-inset-bottom))]"), true);
  assert.equal(projectDetailLoadingSource.includes("fixed inset-x-3 bottom-3 z-40"), false);
  assert.equal(projectDetailLoadingSource.includes('aria-label="헤더 작업 더보기"'), false);
  assert.equal(projectDetailLoadingSource.includes('aria-label="최근 변경 이력"'), true);
  assert.equal(projectDetailLoadingSource.includes('aria-label="프로젝트 공유하기"'), false);
  assert.equal(projectDetailLoadingSource.includes("<Share2"), false);
  assert.equal(projectDetailLoadingSource.includes('aria-label="피드백 보내기"'), true);
  assert.equal(projectDetailLoadingSource.includes("MessageSquare"), true);
  assert.equal(projectDetailLoadingSource.includes("<MessageSquare size={17} aria-hidden />"), true);
  assert.equal(projectDetailLoadingSource.includes("<CircleUserRound size={17} aria-hidden />"), true);
  assert.equal(projectDetailLoadingSource.includes("<CircleUserRound size={18} aria-hidden />"), false);
  assert.equal(projectDetailLoadingSource.includes("hidden size-9 items-center justify-center rounded-md bg-surface text-text-secondary sm:inline-flex"), false);
  assert.equal(projectDetailLoadingSource.includes("flex min-h-0 flex-1 flex-col lg:flex-row"), true);
  assert.equal(projectDetailLoadingSource.includes("overflow-x-auto border-b border-border-subtle bg-surface-muted px-2 py-2 lg:w-12 lg:border-b-0 lg:border-r lg:py-3"), true);
  assert.equal(projectDetailLoadingSource.includes("h-8 w-px shrink-0 bg-border-subtle lg:h-px lg:w-full"), true);
  assert.equal(projectDetailLoadingSource.includes("lg:mt-auto"), true);
  assert.equal(projectDetailLoadingSource.includes("aria-label=\"테이블 표시 방식 준비 중\""), true);
});

test("project detail loading keeps the canvas area free of table skeletons", () => {
  assert.equal(projectDetailLoadingSource.includes("bg-[linear-gradient(90deg,var(--canvas-grid)_1px,transparent_1px)"), true);
  assert.equal(projectDetailLoadingSource.includes("absolute left-20 top-20 h-48 w-72"), false);
  assert.equal(projectDetailLoadingSource.includes("absolute left-[28rem] top-64 h-40 w-64"), false);
  assert.equal(projectDetailLoadingSource.includes("absolute bottom-4 right-4 h-40 w-56"), false);
});

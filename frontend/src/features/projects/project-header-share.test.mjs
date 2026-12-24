import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const headerSource = readFileSync(new URL("./project-header.tsx", import.meta.url), "utf8");
const shareSource = readFileSync(new URL("./project-share-button.tsx", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../../app/projects/[projectId]/page.tsx", import.meta.url), "utf8");
const sharePageSource = readFileSync(new URL("../../app/share/[shareToken]/page.tsx", import.meta.url), "utf8");
const appShellSource = readFileSync(new URL("../../components/layout/app-shell.tsx", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");

test("project shell places project sharing between history and user menu", () => {
  assert.equal(headerSource.includes("ProjectShareButton"), false);
  assert.equal(appShellSource.includes("projectAction"), true);
  assert.equal(appShellSource.indexOf('aria-label="최근 변경 이력"') < appShellSource.indexOf("{projectAction ? ("), true);
  assert.equal(appShellSource.indexOf("{projectAction ? (") < appShellSource.indexOf('aria-label="내정보"'), true);
  assert.equal(pageSource.includes("projectAction={"), true);
});

test("project detail header keeps compact controls from forcing mobile overflow", () => {
  assert.equal(headerSource.includes("flex min-w-0 flex-1 items-center gap-1 sm:gap-2"), true);
  assert.equal(appShellSource.includes("const headerClassName ="), true);
  assert.equal(appShellSource.includes("ml-auto inline-flex shrink-0 items-center gap-0.5 sm:gap-1"), true);
});

test("app shell keeps standard pages constrained while project detail opts into full width", () => {
  assert.equal(appShellSource.includes('"mx-auto flex h-full w-full max-w-[1440px] items-center gap-1 px-2 sm:gap-4 sm:px-4"'), true);
  assert.equal(appShellSource.includes('"flex h-full w-full items-center gap-1 px-2 sm:gap-4 sm:px-4"'), true);
  assert.equal(appShellSource.includes('<main className="pt-14">'), true);
  assert.equal(appShellSource.includes('contentWidth?: "constrained" | "full";'), true);
  assert.equal(appShellSource.includes('contentWidth = "constrained"'), true);
  assert.equal(appShellSource.includes('contentWidth === "full"'), true);
  assert.equal(appShellSource.includes('<div className={headerClassName}>'), true);
  assert.equal(pageSource.includes('contentWidth="full"'), true);
  assert.equal(sharePageSource.includes('contentWidth="full"'), true);
});

test("project workspace uses one server-rendered clock snapshot for relative dates", () => {
  assert.equal(pageSource.includes("dateSnapshot={new Date().toISOString()}"), true);
  assert.equal(sharePageSource.includes("dateSnapshot={new Date().toISOString()}"), true);
  assert.equal(workspaceSource.includes("dateSnapshot: string;"), true);
  assert.equal(workspaceSource.includes("const dateSnapshotDate = useMemo(() => getSafeDateSnapshot(dateSnapshot), [dateSnapshot]);"), true);
  assert.equal(workspaceSource.includes("formatDashboardDateTime(getSafeDateValue(folder.latestUpdatedAt, dateSnapshotDate), dateSnapshotDate)"), true);
  assert.equal(workspaceSource.includes("formatDashboardDateTime(new Date(folder.latestUpdatedAt))"), false);
});

test("project detail header exposes history and sharing directly on narrow screens", () => {
  assert.equal(appShellSource.includes("projectMobileAction?: React.ReactNode;"), false);
  assert.equal(appShellSource.includes('aria-label="헤더 작업 더보기"'), false);
  assert.equal(appShellSource.includes('className="relative sm:hidden"'), false);
  assert.equal(appShellSource.includes("hidden size-9 items-center justify-center rounded-md"), false);
  assert.equal(appShellSource.includes('className="relative hidden sm:block"'), false);
  assert.equal(appShellSource.includes('className="relative"'), true);
  assert.equal(appShellSource.includes("최근 변경 이력"), true);
  assert.equal(appShellSource.includes("{projectMobileAction ?? projectAction}"), false);
  assert.equal(pageSource.includes("projectMobileAction={"), false);
  assert.equal(pageSource.includes('variant="menu-item"'), false);
  assert.equal(shareSource.includes('variant?: "icon" | "menu-item";'), true);
  assert.equal(shareSource.includes('span className={isMenuItem ? "" : "sr-only"}'), true);
});

test("project header closes share layer before opening other header overlays", () => {
  const overlayEventSource = readFileSync(new URL("./project-header-overlay-events.ts", import.meta.url), "utf8");

  assert.equal(overlayEventSource.includes('closeProjectShareEventName = "weberd:close-project-share"'), true);
  assert.equal(appShellSource.includes("closeProjectShareLayer"), true);
  assert.equal(appShellSource.includes("if (nextIsOpen) {\n      closeProjectShareLayer();\n    }"), true);
  assert.equal(appShellSource.includes("function toggleHeaderActionsMenu()"), false);
  assert.equal(appShellSource.includes("function toggleUserMenu()"), true);
  assert.equal(appShellSource.includes("setIsHeaderActionsOpen"), false);
  assert.equal(appShellSource.includes("setIsHeaderActionsOpen((previous) =>"), false);
  assert.equal(appShellSource.includes("setIsUserMenuOpen((previous) =>"), false);
  assert.equal(shareSource.includes("useEffect"), true);
  assert.equal(shareSource.includes("window.addEventListener(closeProjectShareEventName, closeShareDialog)"), true);
  assert.equal(shareSource.includes("window.removeEventListener(closeProjectShareEventName, closeShareDialog)"), true);
});

test("project detail exposes owner-only project sharing entry", () => {
  assert.equal(pageSource.includes("ProjectShareButton"), true);
  assert.equal(pageSource.includes("canManageProject"), true);
  assert.equal(headerSource.includes("share"), false);
  assert.equal(pageSource.includes("projectAction={canManageProject(role) ? ("), true);
  assert.equal(pageSource.includes(") : undefined}"), true);
  assert.equal(pageSource.includes("<ProjectShareButton"), true);
  assert.equal(shareSource.includes('aria-label="프로젝트 공유하기"'), true);
  assert.equal(shareSource.includes("<Share2 size={17} aria-hidden />"), true);
  assert.equal(shareSource.includes("size-9"), true);
  assert.equal(shareSource.includes("공유하기</span>"), true);
  assert.equal(shareSource.includes("공유하기\n      </button>"), false);
});

test("project share button opens a member based sharing layer", () => {
  assert.equal(shareSource.includes('"use client"'), true);
  assert.equal(shareSource.includes("Share2"), true);
  assert.equal(shareSource.includes("addMemberAction"), false);
  assert.equal(shareSource.includes("updateProjectShareLinkAction"), false);
  assert.equal(shareSource.includes("NewProjectMemberSetupField"), true);
  assert.equal(shareSource.includes('const shareSummaryRoles = ["EDITOR"] as const;'), false);
  assert.equal(shareSource.includes('role === "OWNER"'), true);
  assert.equal(shareSource.includes("소유자만 공유할 수 있습니다."), true);
  assert.equal(shareSource.includes('aria-label="프로젝트 공유 창 닫기"'), true);
  assert.equal(shareSource.includes('mode="manual-submit"'), true);
  assert.equal(shareSource.includes('name="returnTo"'), false);
  assert.equal(shareSource.includes("onSubmitMembers={addShareMembers}"), true);
  assert.equal(shareSource.includes("isSubmitting={isAddingMembers}"), true);
});

test("project share layer makes the project name prominent without summary badges", () => {
  assert.equal(shareSource.includes('<p className="mt-1 truncate text-lg font-bold text-text-primary">{projectName}</p>'), true);
  assert.equal(shareSource.includes('프로젝트 공유 설정'), true);
  assert.equal(shareSource.includes("shareSummaryRoles.map"), false);
  assert.equal(shareSource.includes("{shareStatusLabel}</span>"), false);
});

test("project share member controls are grouped as one member section", () => {
  assert.equal(shareSource.includes("멤버"), true);
  assert.equal(shareSource.includes("프로젝트를 함께 관리할 가입 회원을 추가하고 현재 멤버를 확인합니다."), true);
  assert.equal(shareSource.includes("멤버 추가"), true);
  assert.equal(shareSource.includes("가입 회원 추가"), false);
  assert.equal(shareSource.includes("프로젝트에 함께 편집할 멤버를 추가합니다."), false);
  assert.equal(shareSource.includes("현재 멤버"), true);
  assert.equal(shareSource.includes("rounded-md border border-border-subtle"), true);
  assert.equal(shareSource.includes("border-t border-border-subtle bg-surface-muted/40"), true);
  assert.equal(shareSource.includes("space-y-3 border-t border-border-subtle pt-4"), false);
});

test("project share layer removes editor members without refreshing", () => {
  const routeSource = readFileSync(new URL("../../app/api/projects/[projectId]/share-members/route.ts", import.meta.url), "utf8");

  assert.equal(routeSource.includes("export async function DELETE"), true);
  assert.equal(routeSource.includes("소유자는 멤버 목록에서 제거할 수 없습니다."), true);
  assert.equal(shareSource.includes("removeShareMember"), true);
  assert.equal(shareSource.includes('method: "DELETE"'), true);
  assert.equal(shareSource.includes('aria-label={`${member.name || member.email || "멤버"} 제거`}'), true);
  assert.equal(shareSource.includes("member.role === \"EDITOR\""), true);
});

test("project share layer sorts current members by owner then english and korean names", () => {
  assert.equal(shareSource.includes(".sort(compareShareMembers)"), true);
  assert.equal(shareSource.includes("function compareShareMembers"), true);
  assert.equal(shareSource.includes('if (firstMember.role === "OWNER" && secondMember.role !== "OWNER")'), true);
  assert.equal(shareSource.includes("getShareMemberSortGroup(firstMemberSortName)"), true);
  assert.equal(shareSource.includes("firstMemberSortGroup !== secondMemberSortGroup"), true);
  assert.equal(shareSource.includes("firstMemberSortName.localeCompare(secondMemberSortName, \"en\")"), true);
  assert.equal(shareSource.includes("function getShareMemberSortGroup"), true);
  assert.equal(shareSource.includes('/^[a-z0-9]/i.test(sortName)'), true);
});

test("project share keeps member list bounded and share link controls fixed", () => {
  assert.equal(shareSource.includes("max-h-80 overflow-auto rounded-md border border-border-subtle"), false);
  assert.equal(shareSource.includes('className="min-h-0 flex-1 px-4 py-4"'), true);
  assert.equal(shareSource.includes("flex min-h-0 flex-1 flex-col"), true);
  assert.equal(shareSource.includes("min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle"), true);
  assert.equal(shareSource.includes('className="border-t border-border-subtle px-4 py-3"'), false);
  assert.equal(shareSource.includes('className="border-t border-border-subtle bg-surface px-4 py-3"'), true);
  assert.equal(
    shareSource.indexOf('<p className="text-sm font-semibold">공유 링크</p>')
      > shareSource.indexOf('className="border-t border-border-subtle bg-surface px-4 py-3"'),
    true,
  );
});

test("project share layer exposes project share link status and toggle", () => {
  const schemaSource = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8");
  const platformActionsSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
  const detailDataSource = readFileSync(new URL("../../server/projects/detail-page-data.ts", import.meta.url), "utf8");
  const routeSource = readFileSync(new URL("../../app/api/projects/[projectId]/share-members/route.ts", import.meta.url), "utf8");
  const pageSource = readFileSync(new URL("../../app/projects/[projectId]/page.tsx", import.meta.url), "utf8");

  assert.equal(schemaSource.includes("isShareEnabled Boolean"), true);
  assert.equal(schemaSource.includes("shareToken  String"), true);
  assert.equal(platformActionsSource.includes("export async function updateProjectShareLinkAction"), true);
  assert.equal(platformActionsSource.includes("randomBytes(24).toString(\"base64url\")"), true);
  assert.equal(detailDataSource.includes("isShareEnabled"), true);
  assert.equal(detailDataSource.includes("shareToken"), true);
  assert.equal(routeSource.includes("shareSettings"), true);
  assert.equal(pageSource.includes("shareSettings={share.shareSettings}"), true);
  assert.equal(shareSource.includes("shareStatusLabel"), false);
  assert.equal(shareSource.includes("링크를 가진 외부 사용자는 접근할 수 없습니다."), true);
  assert.equal(shareSource.includes("링크가 있는 모든 사용자가 읽기 전용으로 볼 수 있습니다."), true);
  assert.equal(shareSource.includes("권한: 읽기 전용"), false);
  assert.equal(shareSource.includes("권한 · 뷰어"), false);
  assert.equal(shareSource.includes("inline-flex h-6 items-center rounded-md bg-surface-muted"), false);
  assert.equal(routeSource.includes("export async function PATCH"), true);
  assert.equal(routeSource.includes("export async function POST"), true);
  assert.equal(routeSource.includes("ProjectRole.EDITOR"), true);
  assert.equal(routeSource.includes("isShareEnabled"), true);
  assert.equal(shareSource.includes("fetch(`/api/projects/${encodeURIComponent(projectId)}/share-members`"), true);
  assert.equal(shareSource.includes('method: "POST"'), true);
  assert.equal(shareSource.includes('method: "PATCH"'), true);
  assert.equal(shareSource.includes("updateProjectShareLinkAction"), false);
  assert.equal(shareSource.includes("useFormStatus"), false);
  assert.equal(shareSource.includes('name="isShareEnabled"'), false);
  assert.equal(shareSource.includes('role="switch"'), true);
  assert.equal(shareSource.includes("aria-checked={isEnabled}"), true);
  assert.equal(shareSource.includes("disabled={!currentShareSettings.isShareEnabled"), false);
  assert.equal(shareSource.includes('type="checkbox"'), false);
  assert.equal(shareSource.includes(">저장<"), false);
  assert.equal(shareSource.includes("useToast"), true);
  assert.equal(shareSource.includes("공유 링크를 활성화했습니다."), false);
  assert.equal(shareSource.includes("공유 링크를 비활성화했습니다."), false);
  assert.equal(shareSource.includes("공유 링크를 복사했습니다."), true);
  assert.equal(shareSource.includes("공유 링크를 복사하지 못했습니다."), true);
  assert.equal(shareSource.includes("grid min-h-9 grid-cols-[minmax(0,1fr)_auto]"), true);
  assert.equal(shareSource.includes('aria-label={copyButtonLabel}'), true);
  assert.equal(shareSource.includes("mt-3 inline-flex h-9 w-full"), false);
  assert.equal(shareSource.includes("min-h-9"), true);
  assert.equal(shareSource.includes("flex min-h-9 items-center"), true);
});

test("project member setup always adds editors without role selection", () => {
  const platformActionsSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
  const setupSource = readFileSync(new URL("./new-project-member-setup-field.tsx", import.meta.url), "utf8");

  assert.equal(platformActionsSource.includes("ProjectRole.EDITOR, ProjectRole."), false);
  assert.equal(platformActionsSource.includes('formData.get("role")'), false);
  assert.equal(platformActionsSource.includes('formData.get("initialMemberRole")'), false);
  assert.equal(setupSource.includes("initialMemberRole"), false);
  assert.equal(setupSource.includes("text-sm font-semibold text-text-secondary\">역할"), false);
  assert.equal(setupSource.includes("여러 명을 한 번에 선택해 역할을 지정해 주세요."), false);
  assert.equal(setupSource.includes("선택한 회원은 편집자로 추가됩니다."), false);
  assert.equal(setupSource.includes("선택한 회원은 현재 멤버로 추가됩니다."), true);
  assert.equal(setupSource.includes("편집자 <span"), false);
  assert.equal(setupSource.includes("현재 멤버 <span"), true);
  assert.equal(setupSource.includes("편집자 멤버가 없습니다."), false);
  assert.equal(setupSource.includes("현재 멤버가 없습니다."), true);
  assert.equal(setupSource.includes("sm:grid-cols-[minmax(0,4.7fr)_minmax(0,1.1fr)_minmax(0,1.35fr)]"), false);
  assert.equal(setupSource.includes("onSubmitMembers?: (userIds: string[]) => Promise<void> | void;"), true);
  assert.equal(setupSource.includes('const shouldSubmitForm = mode === "manual-submit" && !onSubmitMembers;'), true);
});

test("project share layer follows the change history side panel pattern", () => {
  assert.equal(shareSource.includes("fixed inset-x-0 bottom-0 top-14 z-40"), true);
  assert.equal(shareSource.includes('role="dialog"'), true);
  assert.equal(shareSource.includes('className="ml-auto flex h-full w-[32rem]'), true);
  assert.equal(shareSource.includes("motion-safe:animate-[weberd-history-panel_180ms_cubic-bezier(0.2,0.8,0.2,1)]"), true);
  assert.equal(shareSource.includes("min-h-0 flex-1 overflow-y-auto"), false);
  assert.equal(shareSource.includes("min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle"), true);
  assert.equal(shareSource.includes('className="border-t border-border-subtle bg-surface px-4 py-3"'), true);
  assert.equal(shareSource.includes("fixed inset-0 z-50 flex items-center justify-center"), false);
});

test("project member field uses the same compact add button across contexts", () => {
  const setupSource = readFileSync(new URL("./new-project-member-setup-field.tsx", import.meta.url), "utf8");

  assert.equal(setupSource.includes('const fieldGridClass = "grid grid-cols-1 gap-3 items-start min-w-0 sm:grid-cols-[minmax(0,1fr)_3rem]";'), true);
  assert.equal(setupSource.includes('const addButtonLabelClass = "sr-only";'), true);
  assert.equal(setupSource.includes("sm:grid-cols-[minmax(0,1fr)_7rem]"), false);
  assert.equal(setupSource.includes("sm:grid-cols-[minmax(0,1fr)_9rem]"), false);
  assert.equal(setupSource.includes("sm:col-span-2"), false);
  assert.equal(setupSource.includes("whitespace-nowrap"), true);
  assert.equal(setupSource.includes('aria-label="멤버 추가"'), true);
  assert.equal(setupSource.includes('{isFull ? <span className="text-sm font-semibold text-text-secondary">멤버 추가</span> : null}'), false);
  assert.equal(setupSource.includes('className="block min-w-0 self-end"'), true);
  assert.equal(setupSource.includes('<span className={addButtonLabelClass}>멤버 추가</span>'), true);
  assert.equal(setupSource.includes('<span>{isFull ? "멤버 추가" : "추가"}</span>'), false);
});

test("project member combo keeps dropdown close to the input", () => {
  const setupSource = readFileSync(new URL("./new-project-member-setup-field.tsx", import.meta.url), "utf8");

  assert.equal(setupSource.includes("top-full z-10 mt-1"), true);
  assert.equal(setupSource.includes("top-full z-10 mt-2 overflow-hidden"), false);
});

test("project member setup supports searching selectable members", () => {
  const setupSource = readFileSync(new URL("./new-project-member-setup-field.tsx", import.meta.url), "utf8");

  assert.equal(setupSource.includes("memberSearchQuery"), true);
  assert.equal(setupSource.includes("filteredMembers"), true);
  assert.equal(setupSource.includes(".sort(compareSelectableMembers)"), true);
  assert.equal(setupSource.includes("function compareSelectableMembers"), true);
  assert.equal(setupSource.includes("getSelectableMemberSortGroup(firstMemberSortName)"), true);
  assert.equal(setupSource.includes("firstMemberSortName.localeCompare(secondMemberSortName, \"en\")"), true);
  assert.equal(setupSource.includes('placeholder={selectedLabel}'), true);
  assert.equal(setupSource.includes('onFocus={() => setOpen(true)}'), true);
  assert.equal(setupSource.includes('onClick={() => setOpen(true)}'), true);
  assert.equal(setupSource.includes("검색 결과가 없습니다."), true);
  assert.equal(setupSource.includes("member.name.toLowerCase().includes(normalizedSearchQuery)"), true);
  assert.equal(setupSource.includes("member.email.toLowerCase().includes(normalizedSearchQuery)"), true);
  assert.equal(setupSource.includes('aria-label="멤버 검색 및 선택"'), true);
  assert.equal(setupSource.includes('aria-label="멤버 검색"'), false);
  assert.equal(setupSource.includes("border-b border-border-subtle p-2"), false);
});

test("project member setup sorts selected editors like selectable members", () => {
  const setupSource = readFileSync(new URL("./new-project-member-setup-field.tsx", import.meta.url), "utf8");

  assert.equal(setupSource.includes("sortedEditorMembers"), true);
  assert.equal(setupSource.includes("[...editorMembers].sort(compareAddedMembers)"), true);
  assert.equal(setupSource.includes("function compareAddedMembers"), true);
  assert.equal(setupSource.includes("{sortedEditorMembers\n                        .slice"), true);
  assert.equal(setupSource.includes("sortedEditorMembers.map((member) =>"), true);
});

test("project detail page passes lightweight share entry to the header", () => {
  assert.equal(pageSource.includes("availableMembers"), false);
  assert.equal(pageSource.includes("projectAction={canManageProject(role) ? ("), true);
  assert.equal(pageSource.includes("currentMembers"), true);
  assert.equal(pageSource.includes("selectableMembers"), false);
  assert.equal(pageSource.includes("returnTo={share.returnTo}"), true);
});

test("project detail header uses compact dashboard date text", () => {
  const detailDataSource = readFileSync(new URL("../../server/projects/detail-page-data.ts", import.meta.url), "utf8");

  assert.equal(detailDataSource.includes("formatDashboardDateTime"), true);
  assert.equal(detailDataSource.includes("const latestUpdatedAtText = formatDashboardDateTime(latestUpdatedAt);"), true);
  assert.equal(detailDataSource.includes("const latestUpdatedAtText = formatDateTime(latestUpdatedAt);"), false);
});

test("project detail page does not pass unused status params into workspace client", () => {
  const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");

  assert.equal(pageSource.includes("bulkUpdated={query.bulkUpdated}"), false);
  assert.equal(pageSource.includes("imported={query.imported}"), false);
  assert.equal(pageSource.includes("importWarning={query.importWarning}"), false);
  assert.equal(workspaceSource.includes("bulkUpdated?: string;"), false);
  assert.equal(workspaceSource.includes("imported?: string;"), false);
  assert.equal(workspaceSource.includes("importWarning?: string;"), false);
});

test("project detail page renders a friendly permission error", () => {
  assert.equal(pageSource.includes("PermissionError"), true);
  assert.equal(pageSource.includes("프로젝트에 접근할 수 없습니다."), true);
  assert.equal(pageSource.includes("대시보드로 돌아가기"), true);
});

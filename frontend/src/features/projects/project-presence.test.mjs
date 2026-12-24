import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const schemaSource = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8");
const appShellSource = readFileSync(new URL("../../components/layout/app-shell.tsx", import.meta.url), "utf8");
const presenceComponentSource = readFileSync(new URL("./project-presence.tsx", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("./project-workspace-client.tsx", import.meta.url), "utf8");
const folderTreeSource = readFileSync(new URL("./project-folder-tree.tsx", import.meta.url), "utf8");
const canvasSource = readFileSync(new URL("./canvas-zoom-controller.tsx", import.meta.url), "utf8");
const editorWorkspaceSource = readFileSync(new URL("./project-editor-workspace.tsx", import.meta.url), "utf8");
const projectPageSource = readFileSync(new URL("../../app/projects/[projectId]/page.tsx", import.meta.url), "utf8");
const sharePageSource = readFileSync(new URL("../../app/share/[shareToken]/page.tsx", import.meta.url), "utf8");

test("ProjectPresence model stores heartbeat scope without personal contact fields", () => {
  assert.equal(schemaSource.includes("model ProjectPresence"), true);
  assert.equal(schemaSource.includes("lastSeenAt"), true);
  assert.equal(schemaSource.includes("editingTargetType"), true);
  assert.equal(schemaSource.includes("@@index([projectId, folderId, lastSeenAt])"), true);
  assert.equal(schemaSource.includes("emailEncrypted String? @map(\"presence_email\")"), false);
  assert.equal(schemaSource.includes("phoneNumberEncrypted String? @map(\"presence_phone\")"), false);
});

test("presence timing supports folder edit lock expiry policy", () => {
  assert.equal(presenceComponentSource.includes("const heartbeatIntervalMs = 60_000;"), true);
  assert.equal(presenceComponentSource.includes("const presencePollIntervalMs = 60_000;"), true);

  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");
  assert.equal(presenceSource.includes("const presenceTtlMs = 10 * 60_000;"), true);
});

test("presence sends a best-effort leave request when the page exits", () => {
  const memberPresenceRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/presence/route.ts", import.meta.url), "utf8");
  const sharedPresenceRouteSource = readFileSync(new URL("../../app/api/share/[shareToken]/presence/route.ts", import.meta.url), "utf8");
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");

  assert.equal(presenceComponentSource.includes("sendPresenceLeave"), true);
  assert.equal(presenceComponentSource.includes("navigator.sendBeacon"), true);
  assert.equal(presenceComponentSource.includes('"pagehide"'), true);
  assert.equal(presenceComponentSource.includes('"beforeunload"'), true);
  assert.equal(presenceComponentSource.includes('"visibilitychange"'), false);
  assert.equal(presenceComponentSource.includes("keepalive: true"), true);
  assert.equal(memberPresenceRouteSource.includes("deleteMemberProjectPresence"), true);
  assert.equal(sharedPresenceRouteSource.includes("deleteSharedProjectPresence"), true);
  assert.equal(presenceSource.includes("deleteMemberProjectPresence"), true);
  assert.equal(presenceSource.includes("deleteSharedProjectPresence"), true);
});

test("presence exposes folder edit lock and self release action only", () => {
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");

  assert.equal(presenceSource.includes("folderEditLock"), true);
  assert.equal(presenceSource.includes("folderEditLocks"), true);
  assert.equal(presenceSource.includes("isCurrentViewer"), true);
  assert.equal(presenceSource.includes("editLockToken"), true);
  assert.equal(presenceSource.includes("editLockExpiresAt"), true);
  assert.equal(presenceSource.includes("isSameEditLockTarget"), true);
  assert.equal(presenceSource.includes("releaseMemberFolderEditLock"), true);
  assert.equal(presenceComponentSource.includes("CurrentFolderEditLockNotice"), true);
  assert.equal(presenceComponentSource.includes("잠금 해제"), false);
  assert.equal(workspaceSource.includes("!presenceSnapshot.folderEditLock.isCurrentViewer"), true);
  assert.equal(workspaceSource.includes("updateSelection({ folderId: selectedFolder.id }, \"none\");"), true);
  assert.equal(workspaceSource.includes("refreshPresenceSnapshot"), true);
  assert.equal(workspaceSource.includes("effectiveCanEdit"), true);
});

test("presence snapshot keeps self edit locks visible after changing folders", () => {
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");

  assert.equal(presenceSource.includes("const folderEditLocks = rows.map(toParticipant).filter(isActiveEditLockParticipant);"), true);
  assert.equal(presenceSource.includes("folderEditLocks,"), true);
  assert.equal(presenceComponentSource.includes("folderEditLocks: []"), true);
  assert.equal(presenceComponentSource.includes("payload?.folderEditLocks"), true);
  assert.equal(workspaceSource.includes("presenceSnapshot.folderEditLocks"), true);
});

test("folder edit lock survives page leave until its lease expires", () => {
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");

  assert.equal(presenceSource.includes("activeEditLockWhere"), true);
  assert.equal(presenceSource.includes("deleteMemberProjectPresence"), true);
  assert.equal(presenceSource.includes("editLockExpiresAt: { gte: now }"), true);
  assert.equal(presenceSource.includes("data: leavePresenceData"), true);
});

test("member editing saves require the current folder edit lock token", () => {
  const platformSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
  const platformSchemaSource = readFileSync(new URL("../../server/actions/platform/schemas.ts", import.meta.url), "utf8");
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");

  assert.equal(platformSchemaSource.includes("editLockToken: z.string().trim().optional()"), true);
  assert.equal(platformSource.includes("assertCurrentFolderEditLockToken"), true);
  assert.equal(platformSource.includes("validateMemberFolderEditLockToken"), true);
  assert.equal(workspaceSource.includes('formData.set("editLockToken", editLockToken)'), true);
  assert.equal(presenceSource.includes("expiredSelfEditLock"), true);
  assert.equal(presenceSource.includes("activeOtherEditLock"), true);
  assert.equal(presenceSource.includes("claimMemberFolderEditLock"), true);
});

test("folder-level project mutations validate the edit lock on the server", () => {
  const platformSource = readFileSync(new URL("../../server/actions/platform.ts", import.meta.url), "utf8");
  const lockedActionNames = [
    "createTableAction",
    "updateFolderAction",
    "deleteFolderAction",
    "duplicateTableAction",
    "updateTableAction",
    "updateTablePositionAction",
    "updateTablePositionsAction",
    "createTextNoteAction",
    "updateTextNoteAction",
    "deleteTextNoteAction",
    "arrangeDiagramAction",
    "deleteTableAction",
    "createColumnAction",
    "createColumnsAction",
    "reorderColumnAction",
    "updateColumnAction",
    "bulkUpdateColumnsAction",
    "saveColumnGridAction",
    "deleteColumnAction",
    "saveConstraintAction",
    "deleteConstraintAction",
    "createRelationshipAction",
    "deleteRelationshipAction",
    "updateRelationshipRouteAction",
  ];

  for (const actionName of lockedActionNames) {
    const start = platformSource.indexOf(`export async function ${actionName}`);
    assert.notEqual(start, -1, `${actionName} should exist`);
    const nextAction = platformSource.indexOf("export async function ", start + 1);
    const actionSource = platformSource.slice(start, nextAction === -1 ? undefined : nextAction);
    assert.equal(actionSource.includes("assertCurrentFolderEditLockToken"), true, `${actionName} should validate edit lock`);
  }
});

test("workspace sends the current edit lock token with folder mutation actions", () => {
  const tokenWrappedProps = [
    "arrangeDiagramAction",
    "createTableAction",
    "createTextNoteAction",
    "duplicateTableAction",
    "deleteFolderAction",
    "deleteTableAction",
    "deleteTextNoteAction",
    "updateFolderAction",
    "updateTablePositionAction",
    "updateTablePositionsAction",
    "updateTextNoteAction",
  ];

  assert.equal(workspaceSource.includes("withCurrentEditLockTokenFormAction"), true);
  assert.equal(workspaceSource.includes("withCurrentEditLockTokenMutationAction"), true);
  assert.equal(workspaceSource.includes("withCurrentEditLockTokenDuplicateAction"), true);
  assert.equal(workspaceSource.includes("markFolderEditingFromFormData"), true);
  assert.equal(workspaceSource.includes("await markFolderEditingFromFormData(formData);"), true);

  for (const propName of tokenWrappedProps) {
    const pattern = new RegExp(`${propName}=\\{withCurrentEditLockToken`);
    assert.equal(pattern.test(workspaceSource), true, `${propName} should include the edit lock token`);
  }
});

test("project member presence route supports lock release", () => {
  const memberPresenceRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/presence/route.ts", import.meta.url), "utf8");
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");

  assert.equal(memberPresenceRouteSource.includes("export async function DELETE"), true);
  assert.equal(memberPresenceRouteSource.includes("releaseMemberFolderEditLock"), true);
  assert.equal(presenceSource.includes("userId"), true);
  assert.equal(presenceSource.includes("projectId_userId"), true);
});

test("project member presence route uses lightweight API auth and avoids duplicate role checks", () => {
  const memberPresenceRouteSource = readFileSync(new URL("../../app/api/projects/[projectId]/presence/route.ts", import.meta.url), "utf8");
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");
  const permissionsSource = readFileSync(new URL("../../server/projects/permissions.ts", import.meta.url), "utf8");

  assert.equal(memberPresenceRouteSource.includes("getApiProjectUserId(request, projectId)"), true);
  assert.equal(memberPresenceRouteSource.includes("requireUser("), false);
  assert.equal(memberPresenceRouteSource.includes("await requireProjectRole(projectId, userId);"), false);
  assert.equal(memberPresenceRouteSource.includes("skipProjectRoleCheck: true"), true);
  assert.equal(presenceSource.includes("type MemberPresenceAccess"), true);
  assert.equal(permissionsSource.includes("LEFT JOIN \"ProjectMember\""), true);
});

test("presence routes exist for member and shared project heartbeat", () => {
  assert.equal(existsSync(new URL("../../app/api/projects/[projectId]/presence/route.ts", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../app/api/share/[shareToken]/presence/route.ts", import.meta.url)), true);
});

test("presence server code excludes the current viewer from returned lists", () => {
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");

  assert.equal(presenceSource.includes("notCurrentViewer"), true);
  assert.equal(presenceSource.includes("lastSeenAt: { gte: cutoff }"), true);
  assert.equal(presenceSource.includes("displayName"), true);
  assert.equal(presenceSource.includes("email"), false);
  assert.equal(presenceSource.includes("phone"), false);
  assert.equal(presenceSource.includes("sessionToken"), false);
});

test("shared anonymous viewers use guest labels instead of external viewer wording", () => {
  const presenceSource = readFileSync(new URL("../../server/projects/presence.ts", import.meta.url), "utf8");
  const legacyExternalLabel = `${String.fromCharCode(50808, 48512)} ${String.fromCharCode(51312, 54924, 51088)}`;

  assert.equal(presenceSource.includes("게스트"), true);
  assert.equal(presenceSource.includes(" · 게스트"), true);
  assert.equal(presenceSource.includes("guestNameCandidates"), true);
  assert.equal(presenceSource.includes(`return \`${legacyExternalLabel}`), false);
  assert.equal(presenceSource.includes(`|| "${legacyExternalLabel}"`), false);
});

test("header renders project presence avatar group with capped visible users", () => {
  assert.equal(appShellSource.includes("ProjectPresenceSummary"), true);
  assert.equal(presenceComponentSource.includes("visibleParticipants = participants.slice(0, 3)"), true);
  assert.equal(presenceComponentSource.includes("remainingCount"), true);
  assert.equal(presenceComponentSource.includes("현재 프로젝트 접속자"), true);
});

test("header presence trigger uses a circular avatar button shape", () => {
  const headerPresenceSource = presenceComponentSource.slice(
    presenceComponentSource.indexOf("export function ProjectPresenceSummary"),
    presenceComponentSource.indexOf("export function CurrentFolderPresencePanel"),
  );

  assert.equal(headerPresenceSource.includes("rounded-full"), true);
  assert.equal(headerPresenceSource.includes("hover:bg-surface-muted"), false);
  assert.equal(headerPresenceSource.includes("h-9"), false);
  assert.equal(headerPresenceSource.includes("p-0.5"), false);
});

test("header presence trigger highlights only avatar icons on hover", () => {
  const headerPresenceSource = presenceComponentSource.slice(
    presenceComponentSource.indexOf("export function ProjectPresenceSummary"),
    presenceComponentSource.indexOf("export function CurrentFolderPresencePanel"),
  );

  assert.equal(headerPresenceSource.includes("rounded-full ring-2 ring-surface transition group-hover:ring-border-subtle"), true);
  assert.equal(headerPresenceSource.includes("group-hover:ring-text-primary"), false);
  assert.equal(headerPresenceSource.includes("hover:bg-"), false);
});

test("header places current presence before change history, share, and profile actions", () => {
  const presenceIndex = appShellSource.indexOf("<ProjectPresenceSummary");
  const historyIndex = appShellSource.indexOf('aria-label="최근 변경 이력"');
  const projectActionIndex = appShellSource.indexOf("{projectAction ? (");
  const userMenuIndex = appShellSource.indexOf('aria-label="내정보"');

  assert.notEqual(presenceIndex, -1);
  assert.notEqual(historyIndex, -1);
  assert.notEqual(projectActionIndex, -1);
  assert.notEqual(userMenuIndex, -1);
  assert.equal(presenceIndex < historyIndex, true);
  assert.equal(historyIndex < projectActionIndex, true);
  assert.equal(projectActionIndex < userMenuIndex, true);
});

test("header presence popover closes when clicking outside", () => {
  const headerPresenceSource = presenceComponentSource.slice(
    presenceComponentSource.indexOf("export function ProjectPresenceSummary"),
    presenceComponentSource.indexOf("export function CurrentFolderPresencePanel"),
  );

  assert.equal(headerPresenceSource.includes("containerRef"), true);
  assert.equal(headerPresenceSource.includes('document.addEventListener("pointerdown"'), true);
  assert.equal(headerPresenceSource.includes("setIsOpen(false)"), true);
});

test("workspace sends heartbeat and canvas receives current folder presence", () => {
  assert.equal(workspaceSource.includes("useProjectPresenceHeartbeat"), true);
  assert.equal(workspaceSource.includes("editingTargetType"), true);
  assert.equal(workspaceSource.includes("presenceApiPath"), true);
  assert.equal(workspaceSource.includes("void sendPresenceHeartbeat().then"), false);
  assert.equal(canvasSource.includes("CurrentFolderPresencePanel"), true);
  assert.equal(canvasSource.includes("currentFolderPresence"), true);
});

test("current folder presence panel is tucked into the canvas corner", () => {
  assert.equal(presenceComponentSource.includes('className="absolute right-2 top-2 z-20"'), true);
});

test("current folder presence panel does not show redundant current-work label text", () => {
  assert.equal(presenceComponentSource.includes('<span className="font-semibold text-text-primary">현재 업무</span>'), false);
});

test("current folder presence panel stays compact with avatars and short usage text", () => {
  assert.equal(presenceComponentSource.includes("<UsersRound"), false);
  assert.equal(presenceComponentSource.includes("{participant.displayName} ·"), false);
  assert.equal(presenceComponentSource.includes(">사용 중</span>"), true);
  assert.equal(presenceComponentSource.includes("{participant.displayName} · {participant.editingTargetLabel} 편집 중"), false);
});

test("current folder presence panel highlights usage state in green", () => {
  assert.equal(presenceComponentSource.includes('bg-success"'), true);
  assert.equal(presenceComponentSource.includes("text-success"), true);
});

test("current folder presence panel shows only self edit lock as a clickable usage control", () => {
  assert.equal(presenceComponentSource.includes("LockKeyhole"), true);
  assert.equal(presenceComponentSource.includes("folderEditLock?.isCurrentViewer"), true);
  assert.equal(presenceComponentSource.includes("내 업무 편집 모드를 종료합니다."), true);
  assert.equal(presenceComponentSource.includes("사용 중단"), false);
  assert.equal(presenceComponentSource.includes("잠금 해제"), false);
  assert.equal(presenceComponentSource.includes("aria-label={lockActionLabel}"), true);
  assert.equal(presenceComponentSource.includes('const lockTitle = "편집중";'), true);
  assert.equal(presenceComponentSource.includes("ml-auto inline-flex size-6"), true);
});

test("folder tree shows active edit locks without wrapping folder metadata", () => {
  assert.equal(workspaceSource.includes("getFolderEditLockIndicators"), true);
  assert.equal(workspaceSource.includes("editLockIndicator"), true);
  assert.equal(folderTreeSource.includes("LockKeyhole"), true);
  assert.equal(folderTreeSource.includes('title={folder.editLockIndicator.label}'), true);
  assert.equal(folderTreeSource.includes("whitespace-nowrap"), true);
  assert.equal(folderTreeSource.includes("min-w-0 flex-1"), true);
});

test("project workspace keeps sidebar and canvas scrollbars from shifting layout", () => {
  assert.equal(editorWorkspaceSource.includes("scrollbar-gutter:stable"), true);
  assert.equal(editorWorkspaceSource.includes("min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]"), true);
  assert.equal(canvasSource.includes("overflow-auto"), true);
  assert.equal(canvasSource.includes("[scrollbar-gutter:stable]"), true);
});

test("current folder presence panel does not open a detail popover", () => {
  const currentFolderPanelSource = presenceComponentSource.slice(
    presenceComponentSource.indexOf("export function CurrentFolderPresencePanel"),
    presenceComponentSource.indexOf("function PresencePopover"),
  );

  assert.equal(currentFolderPanelSource.includes("setIsOpen"), false);
  assert.equal(currentFolderPanelSource.includes("PresencePopover"), false);
  assert.equal(currentFolderPanelSource.includes("aria-haspopup"), false);
});

test("member and shared project pages wire presence endpoints", () => {
  assert.equal(projectPageSource.includes('presence={{ projectId: project.id, apiPath: `/api/projects/${project.id}/presence` }}'), true);
  assert.equal(projectPageSource.includes('presenceApiPath={`/api/projects/${project.id}/presence`}'), true);
  assert.equal(sharePageSource.includes('presence={{ projectId: project.id, apiPath: `/api/share/${shareToken}/presence` }}'), true);
  assert.equal(sharePageSource.includes('presenceApiPath={`/api/share/${shareToken}/presence`}'), true);
});

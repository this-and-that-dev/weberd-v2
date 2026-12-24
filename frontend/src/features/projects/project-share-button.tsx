"use client";

import type { ProjectRole } from "@prisma/client";
import { Check, Link2, Share2, UserMinus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { closeProjectShareEventName, notifyProjectShareLayerOpen } from "@/features/projects/project-header-overlay-events";
import { NewProjectMemberSetupField } from "@/features/projects/new-project-member-setup-field";
import { getProjectSaveFailureMessage } from "@/features/projects/project-save-status";
import { UserAvatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast-provider";

type ShareMemberRole = Extract<ProjectRole, "OWNER" | "EDITOR">;

type ProjectShareMember = {
  id: string;
  image?: string | null;
  name: string | null;
  email: string | null;
  role: ProjectRole;
};

type ProjectShareSelectableMember = {
  id: string;
  image?: string | null;
  name: string;
  email: string;
};

type ProjectShareSettings = {
  isShareEnabled: boolean;
  shareToken: string;
};

type ProjectShareButtonProps = {
  currentMembers: ProjectShareMember[];
  projectId: string;
  projectName: string;
  returnTo: string;
  role: ProjectRole;
  shareSettings: ProjectShareSettings;
  variant?: "icon" | "menu-item";
};

type ProjectShareState = {
  error: string | null;
  isLoading: boolean;
  members: ProjectShareMember[];
  projectId: string;
  selectableMembers: ProjectShareSelectableMember[] | null;
  shareSettings: ProjectShareSettings;
};

const shareRoleLabel: Record<ShareMemberRole, string> = {
  OWNER: "소유자",
  EDITOR: "편집자",
};

export function ProjectShareButton({
  currentMembers,
  projectId,
  projectName,
  role,
  shareSettings,
  variant = "icon",
}: ProjectShareButtonProps) {
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [isAddingMembers, setIsAddingMembers] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [isShareSaving, setIsShareSaving] = useState(false);
  const [shareState, setShareState] = useState<ProjectShareState>({
    error: null,
    isLoading: false,
    members: currentMembers,
    projectId,
    selectableMembers: null,
    shareSettings,
  });
  const canShare = role === "OWNER";
  const currentShareState =
    shareState.projectId === projectId
      ? shareState
      : {
          error: null,
          isLoading: false,
          members: currentMembers,
          projectId,
          selectableMembers: null,
          shareSettings,
        };
  const shareMembers = currentShareState.members.filter(isSharePanelMember).sort(compareShareMembers);
  const selectableMembers = currentShareState.selectableMembers;
  const currentShareSettings = currentShareState.shareSettings;
  const isMembersLoading = currentShareState.isLoading;
  const membersError = currentShareState.error;
  const copyButtonLabel = copyStatus === "copied" ? "복사됨" : copyStatus === "failed" ? "복사 실패" : "링크 복사";
  const shareUrlPath = `/share/${currentShareSettings.shareToken}`;
  const shareStatusDescription = currentShareSettings.isShareEnabled
    ? "링크가 있는 모든 사용자가 읽기 전용으로 볼 수 있습니다."
    : "링크를 가진 외부 사용자는 접근할 수 없습니다.";
  const isMenuItem = variant === "menu-item";

  useEffect(() => {
    function closeShareDialog() {
      setIsOpen(false);
    }

    window.addEventListener(closeProjectShareEventName, closeShareDialog);
    return () => {
      window.removeEventListener(closeProjectShareEventName, closeShareDialog);
    };
  }, []);

  async function openShareDialog() {
    notifyProjectShareLayerOpen();
    setIsOpen(true);

    if (selectableMembers || isMembersLoading) {
      return;
    }

    setShareState({
      error: null,
      isLoading: true,
      members: shareMembers,
      projectId,
      selectableMembers,
      shareSettings: currentShareSettings,
    });

    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/share-members`);
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "공유 멤버 정보를 불러오지 못했습니다.");
      }

      setShareState({
        error: null,
        isLoading: false,
        members: payload.currentMembers ?? currentMembers,
        projectId,
        selectableMembers: payload.selectableMembers ?? [],
        shareSettings: payload.shareSettings ?? currentShareSettings,
      });
    } catch (error) {
      setShareState({
        error: error instanceof Error ? error.message : "공유 멤버 정보를 불러오지 못했습니다.",
        isLoading: false,
        members: shareMembers,
        projectId,
        selectableMembers: [],
        shareSettings: currentShareSettings,
      });
    }
  }

  async function copyProjectLink() {
    if (!currentShareSettings.isShareEnabled) {
      return;
    }

    const shareUrl = new URL(shareUrlPath, window.location.origin).href;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        copyTextWithFallback(shareUrl);
      }

      setCopyStatus("copied");
      showToast("공유 링크를 복사했습니다.", { variant: "success" });
    } catch {
      const copied = copyTextWithFallback(shareUrl);
      setCopyStatus(copied ? "copied" : "failed");
      showToast(copied ? "공유 링크를 복사했습니다." : "공유 링크를 복사하지 못했습니다.", {
        variant: copied ? "success" : "error",
      });
    }

    window.setTimeout(() => setCopyStatus("idle"), 1600);
  }

  async function toggleShareLink() {
    if (isShareSaving) {
      return;
    }

    const nextIsShareEnabled = !currentShareSettings.isShareEnabled;
    const fallbackShareSettings = {
      ...currentShareSettings,
      isShareEnabled: nextIsShareEnabled,
    };

    setIsShareSaving(true);

    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/share-members`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isShareEnabled: nextIsShareEnabled,
        }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "공유 링크 설정을 변경하지 못했습니다.");
      }

      setShareState({
        ...currentShareState,
        shareSettings: payload.shareSettings ?? fallbackShareSettings,
      });
    } catch (error) {
      showToast(getProjectSaveFailureMessage(error, "공유 링크 설정을 변경하지 못했습니다."), {
        variant: "error",
      });
    } finally {
      setIsShareSaving(false);
    }
  }

  async function addShareMembers(userIds: string[]) {
    if (isAddingMembers) {
      return;
    }

    setIsAddingMembers(true);

    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/share-members`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userIds,
        }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "멤버를 추가하지 못했습니다.");
      }

      setShareState({
        error: null,
        isLoading: false,
        members: payload.currentMembers ?? currentShareState.members,
        projectId,
        selectableMembers: payload.selectableMembers ?? currentShareState.selectableMembers ?? [],
        shareSettings: payload.shareSettings ?? currentShareSettings,
      });
    } catch (error) {
      showToast(getProjectSaveFailureMessage(error, "멤버를 추가하지 못했습니다."), {
        variant: "error",
      });
      throw error;
    } finally {
      setIsAddingMembers(false);
    }
  }

  async function removeShareMember(member: ProjectShareMember) {
    if (member.role !== "EDITOR" || removingMemberId) {
      return;
    }

    setRemovingMemberId(member.id);

    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/share-members`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          memberId: member.id,
        }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "멤버를 제거하지 못했습니다.");
      }

      setShareState({
        error: null,
        isLoading: false,
        members: payload.currentMembers ?? currentShareState.members,
        projectId,
        selectableMembers: payload.selectableMembers ?? currentShareState.selectableMembers ?? [],
        shareSettings: payload.shareSettings ?? currentShareSettings,
      });
    } catch (error) {
      showToast(getProjectSaveFailureMessage(error, "멤버를 제거하지 못했습니다."), {
        variant: "error",
      });
    } finally {
      setRemovingMemberId(null);
    }
  }

  return (
    <>
      <button
        aria-label="프로젝트 공유하기"
        className={
          isMenuItem
            ? "flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-medium text-text-primary transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
            : "inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-surface text-text-secondary transition hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-text-primary"
        }
        disabled={!canShare}
        role={isMenuItem ? "menuitem" : undefined}
        title={canShare ? "프로젝트 공유하기" : "소유자만 공유할 수 있습니다."}
        type="button"
        onClick={() => void openShareDialog()}
      >
        <Share2 size={17} aria-hidden />
        <span className={isMenuItem ? "" : "sr-only"}>공유하기</span>
      </button>

      {isOpen ? (
        <div
          className="fixed inset-x-0 bottom-0 top-14 z-40 bg-slate-950/10 backdrop-blur-[1px] motion-safe:animate-[weberd-history-backdrop_160ms_ease-out]"
          onClick={() => setIsOpen(false)}
          role="presentation"
        >
          <aside
            aria-label="프로젝트 공유"
            aria-modal="true"
            className="ml-auto flex h-full w-[32rem] max-w-[calc(100vw-1rem)] flex-col border-l border-border-subtle bg-surface text-sm shadow-xl motion-safe:animate-[weberd-history-panel_180ms_cubic-bezier(0.2,0.8,0.2,1)] [word-break:keep-all]"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="flex min-w-0 items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap text-xs font-semibold text-text-secondary">
                  <Share2 size={16} aria-hidden />
                  프로젝트 공유 설정
                </p>
                <p className="mt-1 truncate text-lg font-bold text-text-primary">{projectName}</p>
              </div>
              <button
                aria-label="프로젝트 공유 창 닫기"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
                title="닫기"
                type="button"
                onClick={() => setIsOpen(false)}
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 px-4 py-4">
              <div className="flex h-full min-h-0 flex-col">
                <section className="flex min-h-0 flex-1 flex-col space-y-3">
                  <div>
                    <p className="text-sm font-semibold">멤버</p>
                    <p className="mt-1 text-xs leading-5 text-text-muted">
                      프로젝트를 함께 관리할 가입 회원을 추가하고 현재 멤버를 확인합니다.
                    </p>
                  </div>
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-border-subtle">
                    <div className="shrink-0 p-3">
                      <p className="mb-2 text-xs font-semibold text-text-secondary">멤버 추가</p>
                      {isMembersLoading ? (
                        <div className="rounded-md border border-dashed border-border px-3 py-5">
                          <p className="text-sm font-semibold">멤버 정보를 불러오는 중입니다.</p>
                          <p className="mt-1 text-xs text-text-muted">공유 가능한 가입 회원을 확인합니다.</p>
                        </div>
                      ) : membersError ? (
                        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs leading-5 text-[var(--danger-text)]">
                          {membersError}
                        </p>
                      ) : (
                        <NewProjectMemberSetupField
                          members={selectableMembers ?? []}
                          isSubmitting={isAddingMembers}
                          mode="manual-submit"
                          onSubmitMembers={addShareMembers}
                          variant="compact"
                        />
                      )}
                      {!isMembersLoading && !membersError && selectableMembers?.length === 0 ? (
                        <p className="mt-3 text-xs leading-5 text-text-muted">
                          추가할 수 있는 가입 회원이 없습니다. 이미 모든 가입 회원이 이 프로젝트에 참여 중입니다.
                        </p>
                      ) : null}
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col border-t border-border-subtle bg-surface-muted/40 p-3">
                      <p className="mb-2 text-xs font-semibold text-text-secondary">현재 멤버</p>
                      <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle bg-surface">
                        {shareMembers.map((member) => (
                          <div
                            className="flex items-center justify-between gap-3 border-b border-border-subtle px-3 py-2 last:border-b-0"
                            key={member.id}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <UserAvatar image={member.image} name={member.name || member.email || "이름 없음"} size="sm" />
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold">{member.name || member.email || "이름 없음"}</span>
                                <span className="block truncate text-xs text-text-muted">{member.email || "이메일 없음"}</span>
                              </span>
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1">
                              <span className="rounded-md bg-surface-muted px-2 py-1 text-xs font-semibold text-text-secondary">
                                {shareRoleLabel[member.role]}
                              </span>
                              {member.role === "EDITOR" ? (
                                <button
                                  aria-label={`${member.name || member.email || "멤버"} 제거`}
                                  className="inline-flex size-7 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-muted hover:text-red-600 disabled:cursor-wait disabled:text-text-muted"
                                  disabled={removingMemberId === member.id}
                                  title="멤버 제거"
                                  type="button"
                                  onClick={() => void removeShareMember(member)}
                                >
                                  <UserMinus size={14} aria-hidden />
                                </button>
                              ) : null}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

              </div>
            </div>

            <div className="border-t border-border-subtle bg-surface px-4 py-3">
              <section>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">공유 링크</p>
                    <p className="mt-1 text-xs leading-5 text-text-muted">{shareStatusDescription}</p>
                  </div>
                  <ShareLinkToggleSwitch
                    isEnabled={currentShareSettings.isShareEnabled}
                    isSaving={isShareSaving}
                    onToggle={() => void toggleShareLink()}
                  />
                </div>
                {!currentShareSettings.isShareEnabled ? (
                  <p className="mt-3 flex min-h-9 items-center rounded-md border border-border-subtle bg-surface-muted px-3 text-xs leading-5 text-text-muted">
                    공유 링크를 활성화하면 링크를 복사할 수 있습니다.
                  </p>
                ) : (
                  <div className="mt-3 grid min-h-9 grid-cols-[minmax(0,1fr)_auto] overflow-hidden rounded-md border border-border-subtle bg-surface-muted">
                    <p className="truncate px-3 py-2 text-xs text-text-muted">{shareUrlPath}</p>
                    <button
                      aria-label={copyButtonLabel}
                      className="inline-flex h-full w-10 items-center justify-center border-l border-border-subtle text-text-secondary transition hover:bg-surface hover:text-text-primary"
                      title="공유 링크 복사"
                      type="button"
                      onClick={() => void copyProjectLink()}
                    >
                      {copyStatus === "copied" ? <Check size={14} aria-hidden /> : <Link2 size={14} aria-hidden />}
                    </button>
                  </div>
                )}
              </section>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

function copyTextWithFallback(text: string) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.select();

  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

function ShareLinkToggleSwitch({
  isEnabled,
  isSaving,
  onToggle,
}: {
  isEnabled: boolean;
  isSaving: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      aria-checked={isEnabled}
      aria-label={isEnabled ? "공유 링크 비활성화" : "공유 링크 활성화"}
      className={`inline-flex h-8 w-14 items-center rounded-full p-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary disabled:cursor-wait disabled:opacity-70 ${
        isEnabled ? "bg-accent" : "bg-surface-muted"
      }`}
      disabled={isSaving}
      role="switch"
      title={isSaving ? "공유 링크 변경 중" : isEnabled ? "공유 링크 비활성화" : "공유 링크 활성화"}
      type="button"
      onClick={onToggle}
    >
      <span
        className={`size-6 rounded-full bg-white shadow-sm transition ${
          isEnabled ? "translate-x-6" : "translate-x-0"
        }`}
        aria-hidden
      />
      <span className="sr-only">{isSaving ? "변경 중" : isEnabled ? "켜짐" : "꺼짐"}</span>
    </button>
  );
}

function isSharePanelMember(member: ProjectShareMember): member is ProjectShareMember & { role: ShareMemberRole } {
  return member.role in shareRoleLabel;
}

function compareShareMembers(firstMember: ProjectShareMember, secondMember: ProjectShareMember) {
  if (firstMember.role === "OWNER" && secondMember.role !== "OWNER") {
    return -1;
  }

  if (firstMember.role !== "OWNER" && secondMember.role === "OWNER") {
    return 1;
  }

  const firstMemberSortName = getShareMemberSortName(firstMember);
  const secondMemberSortName = getShareMemberSortName(secondMember);
  const firstMemberSortGroup = getShareMemberSortGroup(firstMemberSortName);
  const secondMemberSortGroup = getShareMemberSortGroup(secondMemberSortName);

  if (firstMemberSortGroup !== secondMemberSortGroup) {
    return firstMemberSortGroup - secondMemberSortGroup;
  }

  return firstMemberSortName.localeCompare(secondMemberSortName, "en");
}

function getShareMemberSortName(member: ProjectShareMember) {
  return (member.name || member.email || "").toLowerCase();
}

function getShareMemberSortGroup(sortName: string) {
  return /^[a-z0-9]/i.test(sortName) ? 0 : 1;
}

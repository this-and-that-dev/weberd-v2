"use client";

import {
  CircleUserRound,
  History,
  KeyRound,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Settings,
  User,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { UserAvatar } from "@/components/ui/avatar";
import { BrandLogo } from "@/components/ui/brand-logo";
import { LoadingLink } from "@/components/ui/loading-link";
import { closeProjectShareLayer, openProjectShareEventName } from "@/features/projects/project-header-overlay-events";
import { FeedbackPanel } from "@/features/feedback/feedback-panel";
import { ProjectChangeHistoryPanel, type ProjectChangeHistoryItem } from "@/features/projects/project-change-history-panel";
import { ProjectPresenceSummary } from "@/features/projects/project-presence";

type ProjectInfo = {
  name: string;
  description?: string | null;
};

type AppShellProps = {
  children: React.ReactNode;
  contentWidth?: "constrained" | "full";
  feedbackContext?: FeedbackContext;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  project?: ProjectInfo;
  projectAction?: React.ReactNode;
  projectHeader?: React.ReactNode;
  presence?: {
    apiPath: string;
    projectId: string;
  };
  showUserMenu?: boolean;
  changeHistory?: {
    projectId: string;
    items?: ProjectChangeHistoryItem[];
  };
};

type FeedbackContext = {
  diagramId?: string | null;
  folderId?: string | null;
  projectId?: string | null;
  tableId?: string | null;
};

type ChangeHistoryState = {
  error: string | null;
  isLoading: boolean;
  items: ProjectChangeHistoryItem[];
  loadedAt: number | null;
  projectId: string | null;
};

const changeHistoryCacheTtlMs = 10_000;

export function AppShell({
  children,
  contentWidth = "constrained",
  feedbackContext,
  user,
  project,
  projectAction,
  projectHeader,
  presence,
  showUserMenu = true,
  changeHistory,
}: AppShellProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [currentFeedbackContext, setCurrentFeedbackContext] = useState<FeedbackContext | undefined>(feedbackContext);
  const [isChangeHistoryOpen, setIsChangeHistoryOpen] = useState(false);
  const [changeHistoryState, setChangeHistoryState] = useState<ChangeHistoryState>({
    error: null,
    isLoading: false,
    items: changeHistory?.items ?? [],
    loadedAt: null,
    projectId: changeHistory?.projectId ?? null,
  });
  const userMenuRef = useRef<HTMLDivElement>(null);
  const changeHistoryMenuRef = useRef<HTMLDivElement>(null);
  // 변경 이력 패널은 header의 backdrop-filter 영향을 피하기 위해 header 밖에 렌더링하므로
  // 외부 클릭 판별 시 패널 내부 클릭을 제외할 별도 ref를 유지한다.
  const changeHistoryPanelRef = useRef<HTMLDivElement>(null);
  const displayedUserName = user?.name ?? "사용자";
  const displayedEmail = user?.email ?? "";
  const hasProjectContext = Boolean(project?.name);
  const changeHistoryProjectId = changeHistory?.projectId ?? null;
  const currentChangeHistoryState =
    changeHistoryState.projectId === changeHistoryProjectId
      ? changeHistoryState
      : {
          error: null,
          isLoading: false,
          items: changeHistory?.items ?? [],
          loadedAt: null,
          projectId: changeHistoryProjectId,
        };
  const currentProject = project;
  const contentClassName =
    contentWidth === "full"
      ? "min-h-[calc(100vh-3.5rem)] w-full"
      : "mx-auto min-h-[calc(100vh-3.5rem)] w-full max-w-[1440px]";
  const headerClassName =
    contentWidth === "full"
      ? "flex h-full w-full items-center gap-1 px-2 sm:gap-4 sm:px-4"
      : "mx-auto flex h-full w-full max-w-[1440px] items-center gap-1 px-2 sm:gap-4 sm:px-4";
  const projectInitial = hasProjectContext
    ? (project?.name.trim().charAt(0) || "P").toUpperCase()
    : "W";

  const accountMenuItems = [
    { label: "내정보", href: "/profile", icon: User },
    { label: "설정", href: "/settings", icon: Settings },
  ];

  async function openChangeHistory() {
    const nextIsOpen = !isChangeHistoryOpen;
    setIsChangeHistoryOpen(nextIsOpen);
    setIsUserMenuOpen(false);
    if (nextIsOpen) {
      setIsFeedbackOpen(false);
      closeProjectShareLayer();
    }

    const hasFreshCachedHistory =
      currentChangeHistoryState.loadedAt !== null &&
      Date.now() - currentChangeHistoryState.loadedAt < changeHistoryCacheTtlMs;

    if (!nextIsOpen || !changeHistory || currentChangeHistoryState.isLoading || hasFreshCachedHistory) {
      return;
    }

    setChangeHistoryState({
      error: null,
      isLoading: true,
      items: currentChangeHistoryState.items,
      loadedAt: currentChangeHistoryState.loadedAt,
      projectId: changeHistory.projectId,
    });

    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(changeHistory.projectId)}/recent-changes`, {
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.message ?? "최근 변경 이력을 불러오지 못했습니다.");
      }

      setChangeHistoryState({
        error: null,
        isLoading: false,
        items: payload.items ?? [],
        loadedAt: Date.now(),
        projectId: changeHistory.projectId,
      });
    } catch (error) {
      setChangeHistoryState({
        error: error instanceof Error ? error.message : "최근 변경 이력을 불러오지 못했습니다.",
        isLoading: false,
        items: [],
        loadedAt: null,
        projectId: changeHistory.projectId,
      });
    }
  }

  function toggleUserMenu() {
    const nextIsOpen = !isUserMenuOpen;

    if (nextIsOpen) {
      closeProjectShareLayer();
    }

    if (nextIsOpen) {
      setIsFeedbackOpen(false);
      setIsChangeHistoryOpen(false);
    }

    setIsUserMenuOpen(nextIsOpen);
  }

  function openFeedbackPanel() {
    setIsUserMenuOpen(false);
    setIsChangeHistoryOpen(false);
    closeProjectShareLayer();
    setIsFeedbackOpen(true);
  }

  useEffect(() => {
    function handleFeedbackContextChange(event: Event) {
      if (!(event instanceof CustomEvent) || !event.detail) {
        return;
      }

      setCurrentFeedbackContext({
        diagramId: typeof event.detail.diagramId === "string" ? event.detail.diagramId : null,
        folderId: typeof event.detail.folderId === "string" ? event.detail.folderId : null,
        projectId: typeof event.detail.projectId === "string" ? event.detail.projectId : null,
        tableId: typeof event.detail.tableId === "string" ? event.detail.tableId : null,
      });
    }

    window.addEventListener("weberd:feedback-context", handleFeedbackContextChange);
    return () => {
      window.removeEventListener("weberd:feedback-context", handleFeedbackContextChange);
    };
  }, []);

  useEffect(() => {
    function closeFeedbackForProjectShare() {
      setIsFeedbackOpen(false);
      setIsChangeHistoryOpen(false);
      setIsUserMenuOpen(false);
    }

    window.addEventListener(openProjectShareEventName, closeFeedbackForProjectShare);
    return () => {
      window.removeEventListener(openProjectShareEventName, closeFeedbackForProjectShare);
    };
  }, []);

  useEffect(() => {
    if (!isUserMenuOpen && !isChangeHistoryOpen) {
      return;
    }

    function handleOutsideClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (
        (userMenuRef.current && userMenuRef.current.contains(target)) ||
        (changeHistoryMenuRef.current && changeHistoryMenuRef.current.contains(target)) ||
        (changeHistoryPanelRef.current && changeHistoryPanelRef.current.contains(target))
      ) {
        return;
      }
      if (isUserMenuOpen) {
        setIsUserMenuOpen(false);
      }
      if (isChangeHistoryOpen) {
        setIsChangeHistoryOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
        setIsChangeHistoryOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isUserMenuOpen, isChangeHistoryOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-text-primary">
      <header className="fixed inset-x-0 top-0 z-30 h-14 shrink-0 border-b border-border-subtle bg-surface shadow-[0_1px_0_0_var(--border-subtle)]">
        <div className={headerClassName}>
          {projectHeader ? (
            <div className="min-w-0 flex-1">{projectHeader}</div>
          ) : (
            <LoadingLink className="group flex min-w-0 items-center gap-2.5" href="/" loadingDescription="대시보드를 준비하고 있습니다.">
              <div
                className={`flex size-9 items-center justify-center overflow-hidden rounded-[7px] border transition-colors ${
                  hasProjectContext
                    ? "border-accent bg-accent text-white"
                    : "border-border-subtle bg-surface shadow-[0_1px_2px_rgb(20_25_35/6%)] group-hover:border-border"
                }`}
              >
                {hasProjectContext ? (
                  <span aria-hidden className="font-mono text-xs font-semibold">
                    {projectInitial}
                  </span>
                ) : (
                  <BrandLogo imageClassName="size-[34px]" showWordmark={false} variant="header" />
                )}
              </div>
              <div className="min-w-0">
                {hasProjectContext && currentProject ? (
                  <>
                    <p className="truncate text-sm font-semibold tracking-[-0.01em] text-text-primary">{currentProject.name}</p>
                    <p className="truncate text-xs text-text-muted">{currentProject.description || "설명이 없습니다."}</p>
                  </>
                ) : (
                  <>
                    <p className="truncate text-sm font-bold tracking-[-0.02em] text-text-primary">Web ERD</p>
                    <p className="truncate text-[11px] text-text-muted">ERD 설계 작업공간</p>
                  </>
                )}
              </div>
            </LoadingLink>
          )}

          <div className="ml-auto inline-flex shrink-0 items-center gap-0.5 sm:gap-1">
            <div id="project-canvas-save-slot" className="contents" />
            {presence ? <ProjectPresenceSummary apiPath={presence.apiPath} projectId={presence.projectId} /> : null}

            {changeHistory ? (
              <div className="relative" ref={changeHistoryMenuRef}>
                <button
                  aria-label="최근 변경 이력"
                  aria-expanded={isChangeHistoryOpen}
                  aria-haspopup="dialog"
                  title="최근 변경 이력"
                  className={`inline-flex size-9 items-center justify-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-text-primary ${
                    isChangeHistoryOpen
                      ? "bg-surface-muted text-text-primary"
                      : "bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                  }`}
                  type="button"
                  onClick={() => void openChangeHistory()}
                >
                  <History size={17} aria-hidden />
                </button>
              </div>
            ) : null}

            {projectAction ? (
              <div className="relative">
                {projectAction}
              </div>
            ) : null}

            <button
              aria-label="피드백 보내기"
              title="피드백 보내기"
              className={`inline-flex size-9 items-center justify-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-text-primary ${
                isFeedbackOpen
                  ? "bg-surface-muted text-text-primary"
                  : "bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary"
              }`}
              type="button"
              onClick={openFeedbackPanel}
            >
              <MessageSquare size={17} aria-hidden />
            </button>

            {showUserMenu ? (
            <div className="relative">
              <button
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
                aria-label="내정보"
                title="내정보"
                className={`inline-flex size-9 items-center justify-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-text-primary ${
                  isUserMenuOpen
                    ? "bg-surface-muted text-text-primary"
                    : "bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                }`}
                type="button"
                onClick={toggleUserMenu}
              >
                <CircleUserRound size={17} aria-hidden />
              </button>
              {isUserMenuOpen && (
                <div
                  ref={userMenuRef}
                  className="absolute right-0 top-11 z-40 w-60 rounded-lg border border-border bg-surface p-2 text-sm shadow-[0_12px_28px_rgb(20_25_35/12%)]"
                  role="menu"
                >
                  <div className="px-2 py-2 text-text-primary">
                    <div className="flex min-w-0 items-center gap-2">
                      <UserAvatar image={user?.image} name={displayedUserName} size="sm" />
                      <div className="min-w-0">
                        <p className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                          <UserRound aria-hidden className="shrink-0" size={15} />
                          <span className="min-w-0 truncate">{displayedUserName}</span>
                        </p>
                        <p className="mt-1 flex min-w-0 items-center gap-2 text-xs text-text-muted">
                          <Mail aria-hidden className="shrink-0" size={14} />
                          <span className="min-w-0 truncate">{displayedEmail}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-border-subtle pt-2">
                    {accountMenuItems.map((menuItem) => (
                      <LoadingLink
                        className="block rounded-md px-2 py-2 text-sm text-text-primary hover:bg-surface-muted"
                        href={menuItem.href}
                        key={menuItem.label}
                        loadingDescription={`${menuItem.label} 화면을 준비하고 있습니다.`}
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <span className="inline-flex items-center gap-2">
                          <menuItem.icon size={15} aria-hidden />
                          {menuItem.label}
                        </span>
                      </LoadingLink>
                    ))}
                    <LoadingLink
                      className="block rounded-md px-2 py-2 text-sm text-text-primary hover:bg-surface-muted"
                      href="/mcp-keys"
                      loadingDescription="MCP 키 관리 화면을 준비하고 있습니다."
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <span className="inline-flex items-center gap-2">
                        <KeyRound size={15} aria-hidden />
                        MCP 키 관리
                      </span>
                    </LoadingLink>
                    <LoadingLink
                      className="block rounded-md px-2 py-2 text-sm text-text-primary hover:bg-surface-muted"
                      href="/updates"
                      loadingDescription="업데이트 화면을 준비하고 있습니다."
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Megaphone size={15} aria-hidden />
                        업데이트
                      </span>
                    </LoadingLink>
                    <LoadingLink
                      className="block rounded-md px-2 py-2 text-sm text-text-primary hover:bg-surface-muted"
                      href="/feedback"
                      loadingDescription="피드백 화면을 준비하고 있습니다."
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <span className="inline-flex items-center gap-2">
                        <MessageSquare size={15} aria-hidden />
                        피드백
                      </span>
                    </LoadingLink>
                    <button
                      className="mt-1 block w-full rounded-md px-2 py-2 text-left text-sm text-text-primary hover:bg-surface-muted"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        void signOut({ callbackUrl: "/login", redirect: false }).then(() => {
                          window.location.assign("/login");
                        });
                      }}
                      type="button"
                    >
                      <span className="inline-flex items-center gap-2">
                        <LogOut size={15} aria-hidden />
                        로그아웃
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            ) : null}
          </div>
        </div>
      </header>
      {/* backdrop-filter가 적용된 header 안에 fixed 패널을 두면 containing block이 56px 헤더로 제한되므로 header 밖에서 렌더링한다. */}
      {changeHistory && isChangeHistoryOpen ? (
        <div ref={changeHistoryPanelRef}>
          <ProjectChangeHistoryPanel
            errorMessage={currentChangeHistoryState.error}
            isLoading={currentChangeHistoryState.isLoading}
            items={currentChangeHistoryState.items}
            onClose={() => setIsChangeHistoryOpen(false)}
            onNavigate={() => setIsChangeHistoryOpen(false)}
            projectId={changeHistory.projectId}
          />
        </div>
      ) : null}
      <FeedbackPanel context={currentFeedbackContext} isOpen={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} />
      <main className="pt-14">
        <div className={contentClassName}>{children}</div>
      </main>
    </div>
  );
}

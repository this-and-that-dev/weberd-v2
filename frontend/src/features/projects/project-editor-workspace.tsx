"use client";

import { FolderClosed, FolderOpen } from "lucide-react";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import {
  getProjectWorkspaceGridColumns,
  projectSidebarCollapsedEventName,
  projectWorkspaceFullscreenEventName,
  readProjectSidebarCollapsed,
  readProjectWorkspaceFullscreen,
} from "@/features/projects/project-sidebar-collapse.mjs";

type CollapsedFolderItem = {
  id: string;
  name: string;
};

type ProjectEditorWorkspaceProps = {
  children: ReactNode;
  collapsedFolderItems?: CollapsedFolderItem[];
  onSelectCollapsedFolder?: (folderId: string) => void;
  selectedFolderId?: string;
  sidebarBody: ReactNode;
  sidebarHeader: ReactNode;
};

export function ProjectEditorWorkspace({
  children,
  collapsedFolderItems = [],
  onSelectCollapsedFolder,
  selectedFolderId,
  sidebarBody,
  sidebarHeader,
}: ProjectEditorWorkspaceProps) {
  const isSidebarCollapsed = useProjectSidebarCollapsedState();
  const isWorkspaceFullscreen = useProjectWorkspaceFullscreenState();
  const shouldShowCollapsedSidebar = isWorkspaceFullscreen || isSidebarCollapsed;
  const hasCollapsedFolderItems = collapsedFolderItems.length > 0;
  const workspaceClassName = isWorkspaceFullscreen
    ? "fixed inset-0 z-50 grid min-h-0 min-w-0 overflow-hidden bg-surface transition-[grid-template-columns] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
    // 1024px(lg) 뷰포트에서 바깥 p-2(좌우 16px)를 제외한 1008px에 맞춰 우측 배지·미니맵 잘림을 방지한다.
    : "flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface transition-[grid-template-columns] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:grid lg:min-w-[1008px]";
  const collapsedFolderItemBaseClassName = "group mx-1.5 flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-lg border px-0.5 transition";

  return (
    <section
      className={workspaceClassName}
      style={{ gridTemplateColumns: getProjectWorkspaceGridColumns(shouldShowCollapsedSidebar) }}
    >
      <aside
        aria-label="업무 폴더 탐색 패널"
        className={`relative min-h-0 min-w-0 flex-col border-border-subtle ${
          isWorkspaceFullscreen ? "flex border-r" : "hidden lg:flex lg:max-h-none lg:border-r"
        }`}
        data-collapsed={shouldShowCollapsedSidebar}
      >
        {shouldShowCollapsedSidebar ? (
          <div className="flex h-full w-full flex-col items-center gap-2 overflow-hidden bg-surface-muted px-0 py-2 [animation:weberd-sidebar-fade_180ms_ease-out] motion-reduce:animate-none">
            {hasCollapsedFolderItems ? (
              <div className="grid w-full gap-1.5 overflow-y-auto pb-1 [scrollbar-gutter:stable]">
                {collapsedFolderItems.map((item) => {
                  const isSelected = selectedFolderId === item.id;
                  const folderIconTone = isSelected ? "bg-accent-muted text-accent" : "text-text-muted group-hover:text-text-primary";
                  const folderLabelTone = isSelected ? "text-text-secondary" : "text-text-muted";

                  return (
                    <button
                      aria-label={`${item.name} 업무 폴더로 이동`}
                      className={`${collapsedFolderItemBaseClassName} ${
                        isSelected
                          ? "border-border-subtle bg-surface"
                          : "border-transparent bg-transparent hover:border-border-subtle hover:bg-surface"
                      }`}
                      key={item.id}
                      title={`${item.name} 업무 폴더로 이동`}
                      type="button"
                      onClick={() => onSelectCollapsedFolder?.(item.id)}
                    >
                      <span
                        className={`inline-flex size-6 items-center justify-center rounded-md transition ${folderIconTone}`}
                      >
                        {isSelected ? <FolderOpen size={17} aria-hidden /> : <FolderClosed size={14} aria-hidden />}
                      </span>
                      <span className={`block w-full max-w-[3rem] truncate text-center text-[9px] font-medium leading-none ${folderLabelTone}`}>
                        {getCollapsedFolderRailLabel(item.name)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                aria-label="업무 폴더 없음"
                className={`${collapsedFolderItemBaseClassName} cursor-default border-transparent bg-transparent opacity-70`}
                role="note"
              >
                <span className="inline-flex size-6 items-center justify-center rounded-md text-text-muted">
                  <FolderClosed size={14} aria-hidden />
                </span>
                <span className="block w-full max-w-[3rem] truncate text-center text-[9px] font-medium leading-none text-text-muted">
                  폴더 없음
                </span>
              </div>
            )}
          </div>
        ) : (
          /* 새 업무 폴더 플로팅 패널이 패널 바깥으로 열릴 수 있도록 aside는 overflow-hidden을 쓰지 않는다. */
          <div className="flex h-full min-h-0 w-full min-w-0 flex-col [animation:weberd-sidebar-fade_180ms_ease-out] motion-reduce:animate-none">
            <div className="border-b border-border-subtle p-3">
              {sidebarHeader}
            </div>
            <div className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">{sidebarBody}</div>
          </div>
        )}
      </aside>

      {children}
    </section>
  );
}

function useProjectSidebarCollapsedState() {
  return useSyncExternalStore(
    subscribeProjectSidebarCollapsed,
    readProjectSidebarCollapsed,
    () => false,
  );
}

function useProjectWorkspaceFullscreenState() {
  return useSyncExternalStore(
    subscribeProjectWorkspaceFullscreen,
    readProjectWorkspaceFullscreen,
    () => false,
  );
}

function subscribeProjectSidebarCollapsed(onStoreChange: () => void) {
  window.addEventListener(projectSidebarCollapsedEventName, onStoreChange);
  window.addEventListener("storage", onStoreChange);

  return () => {
    window.removeEventListener(projectSidebarCollapsedEventName, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeProjectWorkspaceFullscreen(onStoreChange: () => void) {
  window.addEventListener(projectWorkspaceFullscreenEventName, onStoreChange);

  return () => {
    window.removeEventListener(projectWorkspaceFullscreenEventName, onStoreChange);
  };
}

function getCollapsedFolderRailLabel(name: string) {
  const trimmedName = name.trim();

  return trimmedName || "폴더";
}

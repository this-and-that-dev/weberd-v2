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
import { ProjectSidebarToggleButton } from "@/features/projects/project-sidebar-toggle-button";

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
    ? "fixed inset-0 z-50 grid min-h-0 min-w-0 overflow-hidden bg-surface"
    : "flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border-subtle bg-surface lg:grid lg:min-w-[1040px]";
  const collapsedFolderItemOffsetClass = isWorkspaceFullscreen ? "mx-0" : "mr-6 ml-0";
  const collapsedFolderItemBaseClassName = `group ${collapsedFolderItemOffsetClass} flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-lg border px-0.5 transition`;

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
        {!isWorkspaceFullscreen ? (
          <ProjectSidebarToggleButton
            className="absolute right-[-4px] top-6 z-20 inline-flex h-12 w-6 items-center justify-center rounded-r-lg rounded-l-sm border border-l-0 border-border-subtle bg-surface/45 text-text-secondary shadow-[inset_0_1px_0_rgb(255_255_255_/_0.45),0_1px_2px_rgb(15_23_42_/_0.16)] backdrop-blur-sm transition before:text-[15px] before:font-black before:content-['‹'] data-[collapsed=true]:before:content-['›'] hover:border-accent hover:bg-surface/65 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary"
            showIcon={false}
          />
        ) : null}
        {shouldShowCollapsedSidebar ? (
          <div className="flex h-full flex-col items-center gap-2 bg-surface-muted px-0 py-2">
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
          <>
            <div className="border-b border-border-subtle p-3">
              {sidebarHeader}
            </div>
            <div className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">{sidebarBody}</div>
          </>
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

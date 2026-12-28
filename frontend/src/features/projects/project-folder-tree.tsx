"use client";

import { FolderClosed, FolderOpen, LockKeyhole, MoreHorizontal, Plus, Table2, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties } from "react";
import type { ReactNode } from "react";
import { LoadingLink } from "@/components/ui/loading-link";

type FormAction = (formData: FormData) => void | Promise<void>;
type CreateTableAction = (formData: FormData) => void | Promise<unknown>;
type FlyoutPanelAnchor = {
  left: number;
  top: number;
};

export type ProjectFolderTreeItem = {
  editLockIndicator?: {
    isCurrentViewer: boolean;
    label: string;
  };
  id: string;
  name: string;
  description: string | null;
  latestUpdatedAtText: string;
  tableCount: number;
  relationshipCount: number;
  tables: {
    id: string;
    name: string;
    displayName: string | null;
    columnCount: number;
    relationshipCount: number;
  }[];
};

type ProjectFolderTreeProps = {
  canEdit: boolean;
  createTableAction: CreateTableAction;
  deleteFolderAction: FormAction;
  folders: ProjectFolderTreeItem[];
  onOpenTableDetails?: (folderId: string, tableId: string) => void;
  onSelectFolder?: (folderId: string) => void;
  onSelectTable?: (folderId: string, tableId: string) => void;
  projectId: string;
  selectedFolderId?: string;
  selectedTableId?: string;
  updateFolderAction: FormAction;
};

export function ProjectFolderTree({
  canEdit,
  createTableAction,
  deleteFolderAction,
  folders,
  onOpenTableDetails,
  onSelectFolder,
  onSelectTable,
  projectId,
  selectedFolderId,
  selectedTableId,
  updateFolderAction,
}: ProjectFolderTreeProps) {
  const [expandedFolderId, setExpandedFolderId] = useState<string | null>(null);

  function selectFolder(folderId: string) {
    onSelectFolder?.(folderId);
  }

  function selectTable(folderId: string, tableId: string) {
    setExpandedFolderId(folderId);
    onSelectTable?.(folderId, tableId);
  }

  function openTableDetails(folderId: string, tableId: string) {
    setExpandedFolderId(folderId);
    onOpenTableDetails?.(folderId, tableId);
  }

  function toggleTablePanel(folderId: string) {
    selectFolder(folderId);
    setExpandedFolderId((currentFolderId) => (currentFolderId === folderId ? null : folderId));
  }

  if (folders.length === 0) {
    return (
      <div className="p-4">
        <div className="rounded-md border border-dashed border-border px-4 py-8">
          <p className="text-sm font-semibold">업무 폴더가 없습니다.</p>
          <p className="mt-1 text-sm text-text-secondary">
            {canEdit ? "첫 업무 폴더를 만들어 ERD 작업을 시작하세요." : "조회 가능한 업무 폴더가 아직 없습니다."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border-subtle pb-6">
      {folders.map((folder) => {
        const isSelected = folder.id === selectedFolderId;
        const isExpanded = expandedFolderId === folder.id;
        const folderClassName = [
          "transition-[padding,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          isSelected ? "bg-accent-muted" : "",
          isExpanded ? "pb-3" : "",
        ].filter(Boolean).join(" ");
        const tableListId = `folder-table-list-${folder.id}`;

        return (
          <div key={folder.id} className={folderClassName}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-3 py-3">
              <FolderSelectionControl
                className="min-w-0 text-left"
                href={`/projects/${projectId}?folderId=${folder.id}`}
                loadingDescription="선택한 업무 폴더를 준비하고 있습니다."
                onSelect={onSelectFolder ? () => selectFolder(folder.id) : undefined}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {isSelected ? <FolderOpen size={17} className="shrink-0 fill-accent-muted text-accent" aria-hidden /> : <FolderClosed size={16} className="shrink-0 text-text-secondary" aria-hidden />}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{folder.name}</span>
                  {folder.editLockIndicator ? (
                    <span
                      aria-label={folder.editLockIndicator.label}
                      className="inline-flex shrink-0 items-center gap-1 text-success"
                      title={folder.editLockIndicator.label}
                    >
                      <span className="size-1.5 rounded-full bg-success" aria-hidden />
                      <LockKeyhole size={12} strokeWidth={2.25} aria-hidden />
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block truncate text-xs text-text-muted">
                  {folder.description ?? "설명이 없습니다."}
                </span>
                <span className="mt-1 block truncate whitespace-nowrap text-xs text-text-muted">
                  테이블 {folder.tableCount}개 · {folder.latestUpdatedAtText}
                </span>
              </FolderSelectionControl>
              <div className="flex items-start gap-1">
                <button
                  aria-controls={tableListId}
                  aria-expanded={isExpanded}
                  aria-label={isExpanded ? `${folder.name} 테이블 목록 닫기` : `${folder.name} 테이블 목록 보기`}
                  className={`inline-flex size-8 items-center justify-center rounded-md ${
                    isExpanded
                      ? "bg-accent-muted text-accent"
                      : "bg-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                  }`}
                  title={isExpanded ? `${folder.name} 테이블 목록 닫기` : `${folder.name} 테이블 목록 보기`}
                  type="button"
                  onClick={() => toggleTablePanel(folder.id)}
                >
                  <Table2 size={15} aria-hidden />
                </button>
                {canEdit ? (
                  <FolderActionMenu
                    deleteFolderAction={deleteFolderAction}
                    folder={folder}
                    projectId={projectId}
                    updateFolderAction={updateFolderAction}
                  />
                ) : null}
              </div>
            </div>

            <div
              aria-hidden={!isExpanded}
              className={`grid transition-[grid-template-rows,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                isExpanded ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0"
              }`}
              id={tableListId}
              inert={!isExpanded}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="mx-3 rounded-md border border-border-subtle bg-surface">
                  <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2">
                    <p
                      aria-label={`${folder.name} 업무 테이블`}
                      className="grid min-w-0 gap-0.5"
                      title={`${folder.name} 업무 테이블`}
                    >
                      <span className="text-xs font-semibold text-text-secondary">테이블</span>
                      <span className="text-[11px] text-text-muted">테이블 {folder.tables.length}개</span>
                    </p>
                    {canEdit ? (
                      <CreateTableMenu
                        createTableAction={createTableAction}
                        folderId={folder.id}
                        projectId={projectId}
                        variant="inline"
                      />
                    ) : null}
                  </div>
                  {folder.tables.length > 0 ? (
                    <div className="space-y-1 p-2 pb-4">
                      {folder.tables.map((table) => (
                        <FolderSelectionControl
                          className={`grid w-full rounded-md px-2 py-2 text-left hover:bg-surface-muted ${
                            selectedTableId === table.id ? "bg-accent-muted text-accent" : ""
                          }`}
                          href={`/projects/${projectId}?folderId=${folder.id}&tableId=${table.id}`}
                          key={table.id}
                          loadingDescription="선택한 테이블 정보를 준비하고 있습니다."
                          onDoubleClick={onOpenTableDetails ? () => openTableDetails(folder.id, table.id) : undefined}
                          onSelect={onSelectTable ? () => selectTable(folder.id, table.id) : undefined}
                        >
                          <span className="grid min-w-0 gap-0.5">
                            <span className="truncate text-xs font-semibold" title={table.displayName || table.name}>
                              {table.displayName || table.name}
                            </span>
                            {table.displayName ? (
                              <span className="truncate font-mono text-[11px] text-text-muted" title={table.name}>
                                {table.name}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-xs text-text-muted">컬럼 {table.columnCount}개</span>
                        </FolderSelectionControl>
                      ))}
                    </div>
                  ) : (
                    <div className="m-2 mb-4 rounded-md border border-dashed border-border px-3 py-4">
                      <p className="text-xs font-semibold text-text-secondary">아직 테이블이 없습니다.</p>
                      <p className="mt-1 text-xs text-text-muted">
                        {canEdit ? "첫 테이블을 만들어 ERD 작업을 시작하세요." : "조회 가능한 테이블이 아직 없습니다."}
                      </p>
                      {canEdit ? (
                        <div className="mt-3">
                          <CreateTableMenu
                            createTableAction={createTableAction}
                            folderId={folder.id}
                            projectId={projectId}
                            variant="primary"
                          />
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FolderSelectionControl({
  children,
  className,
  href,
  loadingDescription,
  onDoubleClick,
  onSelect,
}: {
  children: ReactNode;
  className: string;
  href: string;
  loadingDescription: string;
  onDoubleClick?: () => void;
  onSelect?: () => void;
}) {
  if (onSelect) {
    return (
      <button className={className} type="button" onClick={onSelect} onDoubleClick={onDoubleClick}>
        {children}
      </button>
    );
  }

  return (
    <LoadingLink className={className} href={href} loadingDescription={loadingDescription}>
      {children}
    </LoadingLink>
  );
}

function FolderActionMenu({
  deleteFolderAction,
  folder,
  projectId,
  updateFolderAction,
}: {
  deleteFolderAction: FormAction;
  folder: ProjectFolderTreeItem;
  projectId: string;
  updateFolderAction: FormAction;
}) {
  const [isFolderActionPanelOpen, setIsFolderActionPanelOpen] = useState(false);
  const [isDeleteConfirmed, setIsDeleteConfirmed] = useState(false);
  const { panelAnchor, triggerRef, updatePanelAnchor } = useFlyoutPanelAnchor(isFolderActionPanelOpen);

  function toggleFolderActionPanel() {
    const nextIsOpen = !isFolderActionPanelOpen;
    setIsFolderActionPanelOpen(nextIsOpen);
    setIsDeleteConfirmed(false);
    if (nextIsOpen) {
      updatePanelAnchor();
    }
  }

  function closeFolderActionPanel() {
    setIsFolderActionPanelOpen(false);
    setIsDeleteConfirmed(false);
  }

  return (
    <div className="relative">
      <button
        aria-expanded={isFolderActionPanelOpen}
        aria-label="폴더 액션"
        className={`inline-flex size-8 items-center justify-center rounded-md ${
          isFolderActionPanelOpen
            ? "bg-accent-muted text-accent"
            : "bg-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary"
        }`}
        ref={triggerRef}
        title="폴더 액션"
        type="button"
        onClick={toggleFolderActionPanel}
      >
        <MoreHorizontal size={16} aria-hidden />
      </button>

      {isFolderActionPanelOpen && panelAnchor && typeof document !== "undefined" ? (
        createPortal(
        <div
          className="fixed z-50 w-72 rounded-md border border-border-subtle bg-surface p-3 shadow-lg"
          style={createFlyoutPanelStyle(panelAnchor)}
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold">업무 폴더 수정</p>
              <p className="mt-0.5 text-xs text-text-muted">폴더 정보와 삭제 작업을 관리합니다.</p>
            </div>
            <button
              aria-label="업무 폴더 액션 패널 닫기"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text-primary"
              type="button"
              onClick={closeFolderActionPanel}
            >
              <X size={15} aria-hidden />
            </button>
          </div>
          <form action={updateFolderAction} className="grid gap-2">
            <input name="projectId" type="hidden" value={projectId} />
            <input name="folderId" type="hidden" value={folder.id} />
            <label className="block">
              <span className="text-xs font-semibold text-text-secondary">업무 폴더명</span>
              <input
                className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
                defaultValue={folder.name}
                name="name"
                required
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-text-secondary">설명</span>
              <textarea
                className="mt-1 min-h-20 w-full resize-y rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
                defaultValue={folder.description ?? ""}
                name="description"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="h-9 rounded-md border border-border-subtle bg-surface px-3 text-sm font-medium text-text-secondary hover:bg-surface-muted"
                type="button"
                onClick={closeFolderActionPanel}
              >
                취소
              </button>
              <button className="h-9 rounded-md bg-accent px-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover" type="submit">
                저장
              </button>
            </div>
          </form>
          <form action={deleteFolderAction} className="mt-3 grid gap-2 border-t border-border-subtle pt-3">
            <input name="projectId" type="hidden" value={projectId} />
            <input name="folderId" type="hidden" value={folder.id} />
            <label className="flex cursor-pointer items-start gap-2 text-xs leading-5 text-text-muted">
              <input
                checked={isDeleteConfirmed}
                className="mt-1 cursor-pointer"
                name="confirmed"
                onChange={(event) => setIsDeleteConfirmed(event.currentTarget.checked)}
                type="checkbox"
              />
              테이블 {folder.tableCount}개, 관계 {folder.relationshipCount}개 삭제를 확인합니다.
            </label>
            <button
              className={
                isDeleteConfirmed
                  ? "inline-flex h-9 items-center justify-center gap-2 rounded-md border border-[var(--danger-border)] bg-surface px-3 text-sm font-medium text-[var(--danger-text)] transition-colors hover:bg-[var(--danger-bg)]"
                  : "inline-flex h-9 cursor-not-allowed items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-medium text-text-muted opacity-60"
              }
              disabled={!isDeleteConfirmed}
              type="submit"
            >
              <Trash2 size={14} aria-hidden />
              삭제
            </button>
          </form>
        </div>,
        document.body,
        )
      ) : null}
    </div>
  );
}

export function CreateTableMenu({
  createTableAction,
  folderId,
  projectId,
  variant = "inline",
}: {
  createTableAction: CreateTableAction;
  folderId: string;
  projectId: string;
  variant?: "inline" | "primary";
}) {
  const isPrimary = variant === "primary";
  const [isCreateTablePanelOpen, setIsCreateTablePanelOpen] = useState(false);
  const { panelAnchor, triggerRef, updatePanelAnchor } = useFlyoutPanelAnchor(isCreateTablePanelOpen);

  function toggleCreateTablePanel() {
    const nextIsOpen = !isCreateTablePanelOpen;
    setIsCreateTablePanelOpen(nextIsOpen);
    if (nextIsOpen) {
      updatePanelAnchor();
    }
  }

  function closeCreateTablePanel() {
    setIsCreateTablePanelOpen(false);
  }

  return (
    <div className={isPrimary ? "relative" : "relative ml-auto shrink-0"}>
      <button
        aria-expanded={isCreateTablePanelOpen}
        aria-label="새 테이블"
        className={
          isPrimary
            ? `inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-semibold ${
                isCreateTablePanelOpen
                  ? "bg-accent-muted text-accent"
                  : "bg-accent text-white hover:bg-blue-700"
              }`
            : `ml-auto inline-flex size-7 items-center justify-center rounded-md border text-xs font-semibold ${
                isCreateTablePanelOpen
                  ? "border-accent bg-accent-muted text-accent"
                  : "border-border-subtle text-text-secondary hover:bg-surface-muted"
              }`
        }
        ref={triggerRef}
        title="새 테이블"
        type="button"
        onClick={toggleCreateTablePanel}
      >
        {isPrimary ? (
          <Plus size={16} aria-hidden />
        ) : (
          <span className="relative inline-flex size-4 items-center justify-center" aria-hidden>
            <Table2 size={15} />
            <Plus className="absolute -right-1 -top-1 rounded-full bg-surface" size={9} />
          </span>
        )}
        {isPrimary ? "새 테이블" : null}
      </button>

      {isCreateTablePanelOpen && panelAnchor && typeof document !== "undefined" ? (
        createPortal(
        <form
          action={async (formData) => {
            await createTableAction(formData);
          }}
          className="fixed z-50 w-72 rounded-md border border-border-subtle bg-surface p-3 shadow-lg"
          style={createFlyoutPanelStyle(panelAnchor)}
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold">새 테이블</p>
              <p className="mt-0.5 text-xs text-text-muted">선택한 업무 폴더에 테이블을 추가합니다.</p>
            </div>
            <button
              aria-label="새 테이블 패널 닫기"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text-primary"
              type="button"
              onClick={closeCreateTablePanel}
            >
              <X size={15} aria-hidden />
            </button>
          </div>
          <input name="projectId" type="hidden" value={projectId} />
          <input name="folderId" type="hidden" value={folderId} />
          <label className="block">
            <span className="text-xs font-semibold text-text-secondary">테이블명</span>
            <input
              className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 font-mono text-sm outline-none focus:border-accent"
              name="name"
              placeholder="orders"
              required
            />
          </label>
          <label className="mt-2 block">
            <span className="text-xs font-semibold text-text-secondary">표시명</span>
            <input
              className="mt-1 h-9 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm outline-none focus:border-accent"
              name="displayName"
              placeholder="주문"
            />
          </label>
          <label className="mt-2 block">
            <span className="text-xs font-semibold text-text-secondary">설명</span>
            <textarea
              className="mt-1 min-h-20 w-full resize-y rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
              name="description"
              placeholder="테이블 설명"
            />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              className="inline-flex h-9 items-center justify-center rounded-md border border-border-subtle bg-surface px-3 text-sm font-medium text-text-secondary hover:bg-surface-muted"
              type="button"
              onClick={closeCreateTablePanel}
            >
              취소
            </button>
            <button className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700" type="submit">
              <Plus size={15} aria-hidden />
              생성
            </button>
          </div>
        </form>,
        document.body,
        )
      ) : null}
    </div>
  );
}

function useFlyoutPanelAnchor(isOpen: boolean) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [panelAnchor, setPanelAnchor] = useState<FlyoutPanelAnchor | null>(null);

  function updatePanelAnchor() {
    setPanelAnchor(getFlyoutPanelAnchor(triggerRef.current));
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    updatePanelAnchor();
    window.addEventListener("resize", updatePanelAnchor);
    window.addEventListener("scroll", updatePanelAnchor, true);

    return () => {
      window.removeEventListener("resize", updatePanelAnchor);
      window.removeEventListener("scroll", updatePanelAnchor, true);
    };
  }, [isOpen]);

  return { panelAnchor, triggerRef, updatePanelAnchor };
}

function getFlyoutPanelAnchor(trigger: HTMLButtonElement | null): FlyoutPanelAnchor | null {
  if (!trigger || typeof window === "undefined") {
    return null;
  }

  const panelWidth = 288;
  const viewportPadding = 8;
  const gap = 12;
  const triggerRect = trigger.getBoundingClientRect();
  const left = Math.min(triggerRect.right + gap, window.innerWidth - panelWidth - viewportPadding);
  const top = Math.max(viewportPadding, triggerRect.top);

  return { left, top };
}

function createFlyoutPanelStyle(panelAnchor: FlyoutPanelAnchor): CSSProperties {
  return {
    left: `${panelAnchor.left}px`,
    top: `${panelAnchor.top}px`,
  };
}

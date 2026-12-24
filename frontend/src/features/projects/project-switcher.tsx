"use client";

import type { DbmsType, ProjectRole } from "@prisma/client";
import { ChevronDown, FolderOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { DbmsBadge } from "@/components/ui/dbms-badge";
import { useLoadingOverlay } from "@/components/ui/loading-overlay-provider";
import { ProjectSaveStatusIndicator } from "@/features/projects/project-save-status";
import { dbmsBadgeTone, dbmsLabel } from "@/lib/format/domain";

type ProjectOption = {
  id: string;
  name: string;
  role?: ProjectRole;
  dbmsType?: DbmsType;
};

type ProjectSwitcherProps = {
  isSelectionEnabled?: boolean;
  options: ProjectOption[];
  selectedProjectId: string;
  latestUpdatedAtText?: string;
  preserveSearchKeyword?: string;
  role?: ProjectRole;
  roleLabel?: string;
  variant?: "default" | "compact" | "icon";
};

export function ProjectSwitcher({
  isSelectionEnabled = true,
  latestUpdatedAtText,
  options,
  selectedProjectId,
  preserveSearchKeyword,
  role,
  roleLabel,
  variant = "default",
}: ProjectSwitcherProps) {
  const keyword = preserveSearchKeyword?.trim() ?? "";
  const menuRef = useRef<HTMLDetailsElement | null>(null);
  const router = useRouter();
  const { showLoading } = useLoadingOverlay();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!menuRef.current) {
        return;
      }

      if (!menuRef.current.contains(event.target as Node)) {
        menuRef.current.open = false;
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const selectedProject = options.find((option) => option.id === selectedProjectId);
  const projectRoleText = roleLabel ?? getProjectRoleText(role);
  const compactSummaryClassName =
    "grid h-12 w-full min-w-0 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-transparent bg-surface px-2 py-1 text-left transition sm:max-w-[27rem] sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-3";

  const handleMove = (nextProjectId: string) => {
    const nextSearch = keyword.length > 0 ? `?search=${encodeURIComponent(keyword)}` : "";

    if (menuRef.current) {
      menuRef.current.open = false;
    }

    const executeMove = () => {
      showLoading({
        message: "화면을 불러오는 중",
        description: "선택한 프로젝트를 준비하고 있습니다.",
      });
      router.push(`/projects/${nextProjectId}${nextSearch}`);
    };

    // 미저장 캔버스 변경사항이 있으면 워크스페이스 확인 모달을 먼저 거친다.
    const navigationEvent = new CustomEvent<{ proceed: () => void }>("weberd:request-canvas-navigation", {
      cancelable: true,
      detail: {
        proceed: executeMove,
      },
    });
    const shouldProceedImmediately = window.dispatchEvent(navigationEvent);

    if (shouldProceedImmediately) {
      executeMove();
    }
  };

  if (options.length === 0) {
    return null;
  }

  const compactProjectContent = variant === "compact" ? (
    <>
      <span className="flex min-w-0 flex-col justify-center overflow-hidden">
        <span className="block min-w-0 leading-5">
          <span className="min-w-0 truncate text-sm font-bold leading-5 text-text-primary sm:text-base">{selectedProject?.name ?? "프로젝트 선택"}</span>
        </span>
        <span className="flex h-5 min-w-0 items-center gap-1 overflow-hidden sm:hidden">
          {selectedProject?.dbmsType ? (
            <CompactProjectMetaBadge tone={dbmsBadgeTone(selectedProject.dbmsType)}>
              {dbmsLabel[selectedProject.dbmsType]}
            </CompactProjectMetaBadge>
          ) : null}
          {role ? (
            <CompactProjectMetaBadge tone={roleBadgeTone(role)}>
              {projectRoleText}
            </CompactProjectMetaBadge>
          ) : null}
        </span>
        <span className="hidden min-w-0 leading-none sm:block [&>span]:leading-none">
          <ProjectSaveStatusIndicator
            canEdit={Boolean(role)}
            idleText={latestUpdatedAtText ? `마지막 수정 · ${latestUpdatedAtText}` : undefined}
            projectId={selectedProjectId}
          />
        </span>
      </span>
      <span className="hidden shrink-0 items-center gap-1.5 sm:flex">
        {selectedProject?.dbmsType ? (
          <span className="inline-flex min-w-0">
            <DbmsBadge dbmsType={selectedProject.dbmsType} />
          </span>
        ) : null}
        {role ? <span className="inline-flex min-w-0"><Badge tone={roleBadgeTone(role)}>{projectRoleText}</Badge></span> : null}
      </span>
      {isSelectionEnabled ? <ChevronDown size={16} className="shrink-0 text-text-secondary" aria-hidden /> : null}
    </>
  ) : null;

  if (variant === "compact" && !isSelectionEnabled) {
    return (
      <div
        aria-label="현재 공유 프로젝트"
        className={`relative min-w-0 flex-1 ${compactSummaryClassName} cursor-default`}
        title={selectedProject?.name ?? "현재 공유 프로젝트"}
      >
        {compactProjectContent}
      </div>
    );
  }

  return (
    <details ref={menuRef} className={variant === "compact" ? "relative min-w-0 flex-1" : "relative min-w-0"}>
      <summary
        aria-label="프로젝트 선택"
        className={
          variant === "icon"
            ? "inline-flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-text-secondary transition hover:bg-surface-muted hover:text-text-primary"
            : variant === "compact"
              ? `${compactSummaryClassName} cursor-pointer hover:border-border-subtle hover:bg-surface-muted`
              : "relative flex h-9 w-[17rem] min-w-0 overflow-hidden cursor-pointer list-none items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-xs text-text-muted"
        }
        role="button"
        title="프로젝트 선택"
      >
        <span className="sr-only">프로젝트 선택</span>
        {variant === "icon" ? (
          <ChevronDown size={16} className="opacity-80" aria-hidden />
        ) : variant === "compact" ? compactProjectContent : (
          <>
            <FolderOpen size={14} aria-hidden className="shrink-0" />
            {selectedProject?.dbmsType ? (
              <span
                className="shrink-0"
                title={dbmsLabel[selectedProject.dbmsType]}
              >
                <DbmsBadge dbmsType={selectedProject.dbmsType} />
              </span>
            ) : null}
            <span className="min-w-0 flex-1 truncate">
              {selectedProject?.name ?? "프로젝트 선택"}
            </span>
            <ChevronDown size={14} className="shrink-0 opacity-70" aria-hidden />
          </>
        )}
      </summary>
      <div
        className={`absolute top-full z-30 border border-border-subtle bg-surface shadow-lg ${
          variant === "icon"
            ? "right-0 mt-2 w-[17rem] min-w-[14rem] rounded-md"
            : variant === "compact"
              ? "left-0 mt-1 w-[min(20rem,calc(100vw-1rem))] min-w-0 max-w-[27rem] rounded-md sm:w-[min(27rem,calc(100vw-18rem))] sm:min-w-72"
            : "right-0 mt-[-1px] w-[17rem] min-w-[14rem] rounded-md rounded-t-none border-t-0"
          }`}
      >
        <div className="max-h-[328px] overflow-y-auto overflow-x-hidden py-2 pl-2 pr-1">
          {options.map((option) => (
            <button
              aria-current={option.id === selectedProjectId ? "true" : undefined}
              className={`grid h-10 w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1.5 rounded-md px-2 text-left text-[11px] ${
                option.id === selectedProjectId
                  ? "bg-accent-muted font-semibold"
                  : "hover:bg-surface-muted"
              }`}
              key={option.id}
              onClick={() => {
                if (option.id === selectedProjectId) {
                  if (menuRef.current) {
                    menuRef.current.open = false;
                  }
                  return;
                }
                handleMove(option.id);
              }}
              type="button"
            >
              <span className="min-w-0 truncate text-[11px] font-semibold">
                {option.name}
              </span>
              <span className="shrink-0" title={option.dbmsType ? dbmsLabel[option.dbmsType] : ""}>
                {option.dbmsType ? <DbmsBadge dbmsType={option.dbmsType} /> : null}
              </span>
              {option.role ? <Badge tone={roleBadgeTone(option.role)}>{getProjectRoleText(option.role)}</Badge> : null}
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}

function getProjectRoleText(role?: ProjectRole) {
  return role === "OWNER" ? "소유자" : "편집자";
}

function CompactProjectMetaBadge({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "blue" | "green" | "orange" | "slate" | "red";
}) {
  return (
    <span className={`inline-flex h-4 max-w-[5.5rem] shrink-0 items-center truncate rounded-full border px-1.5 text-[10px] font-semibold leading-none ${compactProjectMetaBadgeToneClass(tone)}`}>
      {children}
    </span>
  );
}

function compactProjectMetaBadgeToneClass(tone: "blue" | "green" | "orange" | "slate" | "red") {
  if (tone === "blue") {
    return "border-[var(--badge-blue-border)] bg-[var(--badge-blue-bg)] text-[var(--badge-blue-text)]";
  }

  if (tone === "green") {
    return "border-[var(--badge-green-border)] bg-[var(--badge-green-bg)] text-[var(--badge-green-text)]";
  }

  if (tone === "orange") {
    return "border-[var(--badge-orange-border)] bg-[var(--badge-orange-bg)] text-[var(--badge-orange-text)]";
  }

  if (tone === "red") {
    return "border-[var(--badge-red-border)] bg-[var(--badge-red-bg)] text-[var(--badge-red-text)]";
  }

  return "border-[var(--badge-slate-border)] bg-[var(--badge-slate-bg)] text-[var(--badge-slate-text)]";
}

function roleBadgeTone(role: ProjectRole) {
  if (role === "OWNER") {
    return "green";
  }

  if (role === "EDITOR") {
    return "blue";
  }

  return "blue";
}

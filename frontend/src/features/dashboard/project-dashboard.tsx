"use client";

import { ArrowUpRight, Clock, Eye, FolderOpen, Pencil, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DbmsBadge } from "@/components/ui/dbms-badge";
import { dbmsLabel, roleLabel } from "@/lib/format/domain";
import { getLastRecentProjectId, getRecentDashboardWork } from "@/features/dashboard/dashboard-recent-work.mjs";
import { markProjectListEntry } from "@/features/projects/project-entry-selection.mjs";

const RECENT_PROJECT_IDS_KEY = "weberd.recentProjectIds.v1";
const MAX_RECENT_PROJECT_COUNT = 8;

type DashboardProject = {
  id: string;
  name: string;
  latestChangeSummary: string | null;
  description: string | null;
  dbmsType: keyof typeof dbmsLabel;
  updatedAt: string;
  updatedAtTime: number;
  role: keyof typeof roleLabel;
  members: number;
  folders: {
    id: string;
    name: string;
    updatedAt: string;
    updatedAtTime: number;
    updatedById: string | null;
    diagrams: {
      id: string;
      name: string;
      updatedAt: string;
      updatedAtTime: number;
      updatedById: string | null;
    }[];
  }[];
};

export function ProjectDashboard({
  currentUserId,
  projects,
}: {
  currentUserId: string;
  projects: DashboardProject[];
}) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [recentProjectIds, setRecentProjectIds] = useState<string[]>([]);
  const projectOptionRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const lastRecentProjectId = useMemo(() => getLastRecentProjectId(recentProjectIds), [recentProjectIds]);

  const orderedProjects = useMemo(
    () =>
      [...projects]
        .map((project, index) => ({ project, index }))
        .sort((leftItem, rightItem) => {
          const currentComparison = leftItem.project.name.localeCompare(
            rightItem.project.name,
            "en",
            { sensitivity: "base" },
          );

          if (currentComparison !== 0) {
            return currentComparison;
          }

          return leftItem.index - rightItem.index;
        })
        .map((entry) => entry.project),
    [projects],
  );
  const selectedProject = useMemo(
    () => orderedProjects.find((project) => project.id === selectedProjectId) ?? orderedProjects[0],
    [orderedProjects, selectedProjectId],
  );
  const recentWork = useMemo(
    () => getRecentDashboardWork(orderedProjects, recentProjectIds, currentUserId),
    [currentUserId, orderedProjects, recentProjectIds],
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const rawValue = window.localStorage.getItem(RECENT_PROJECT_IDS_KEY);
    if (!rawValue) {
      return;
    }

    try {
      const parsed = JSON.parse(rawValue);
      if (!Array.isArray(parsed)) {
        return;
      }

      const ids = parsed.filter((value): value is string => typeof value === "string");
      if (ids.length > 0) {
        queueMicrotask(() => {
          setRecentProjectIds(ids.slice(0, MAX_RECENT_PROJECT_COUNT));
        });
      }
    } catch {}
  }, []);

  const setSelectedProject = (projectId: string) => setSelectedProjectId(projectId);

  const markRecentProject = (projectId: string) => {
    if (typeof window === "undefined") {
      return;
    }

    setRecentProjectIds((currentIds) => {
      const nextIds = [projectId, ...currentIds.filter((id) => id !== projectId)].slice(0, MAX_RECENT_PROJECT_COUNT);
      window.localStorage.setItem(RECENT_PROJECT_IDS_KEY, JSON.stringify(nextIds));
      return nextIds;
    });
  };

  const markProjectListOpen = (projectId: string) => {
    if (typeof window === "undefined") {
      return;
    }

    markProjectListEntry(window.localStorage, projectId);
    markRecentProject(projectId);
  };

  const focusProject = (projectId: string) => {
    requestAnimationFrame(() => {
      projectOptionRefs.current.get(projectId)?.focus();
    });
  };

  const moveToNeighborProject = (currentIndex: number, delta: number) => {
    if (orderedProjects.length === 0) {
      return;
    }

    const nextIndex = (currentIndex + delta + orderedProjects.length) % orderedProjects.length;
    const nextProject = orderedProjects[nextIndex];

    if (!nextProject) {
      return;
    }

    setSelectedProject(nextProject.id);
    focusProject(nextProject.id);
  };

  const handleProjectKeyDown = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveToNeighborProject(index, 1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveToNeighborProject(index, -1);
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      const firstProject = orderedProjects[0];
      if (firstProject) {
        setSelectedProject(firstProject.id);
        focusProject(firstProject.id);
      }
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      const lastProject = orderedProjects[orderedProjects.length - 1];
      if (lastProject) {
        setSelectedProject(lastProject.id);
        focusProject(lastProject.id);
      }
    }
  };

  return (
    <section className="mx-auto w-full max-w-4xl">
      <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-[0_2px_10px_rgb(20_25_35/4%)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-surface px-5 py-4">
          <div>
            <h1 className="text-xl font-bold tracking-[-0.02em]">프로젝트 목록</h1>
            <p className="mt-1 text-sm text-text-secondary">내가 참여 중인 프로젝트</p>
          </div>
          <Link
            href="/projects/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <Sparkles size={16} aria-hidden />
            새 프로젝트
          </Link>
        </div>

        {recentWork ? (
          <div className="border-b border-border-subtle bg-background/60 px-5 py-4" aria-label="최근 작업">
            <div className="grid gap-3.5 rounded-md border border-[var(--info-border)] border-l-[3px] border-l-accent bg-[var(--info-bg)] px-4 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-[13px] font-bold text-text-primary">최근 작업</h2>
                  <span className="inline-flex h-5 items-center rounded-[5px] border border-[var(--info-border)] bg-surface/80 px-2 font-mono text-[11px] font-medium text-[var(--info-text)]">
                    {recentWork.updatedAt}
                  </span>
                </div>
                <p className="mt-1.5 min-w-0 truncate text-[15px] font-bold tracking-[-0.01em] text-text-primary">
                  {recentWork.projectName} · {recentWork.diagramName ?? recentWork.folderName ?? "프로젝트"}
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  바로 이어서 편집 화면으로 이동합니다.
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  {recentWork.latestChangeSummary
                    ? formatLatestChangeSummary(recentWork.latestChangeSummary)
                    : "마지막 작업 내역은 변경 이력 권한이 있을 때 표시됩니다."}
                </p>
              </div>
              <Link
                href={recentWork.href}
                className="inline-flex h-[34px] w-fit items-center gap-2 rounded-md bg-accent px-3 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                onClick={() => markRecentProject(recentWork.projectId)}
              >
                <ArrowUpRight size={16} aria-hidden />
                작업 이어가기
              </Link>
            </div>
          </div>
        ) : null}

        <div className="border-b border-border-subtle bg-surface-muted/40 px-5 py-3">
          <div>
            <h2 className="text-sm font-bold tracking-[-0.01em] text-text-primary">프로젝트 목록</h2>
            <p className="mt-0.5 text-xs text-text-secondary">참여 중인 프로젝트를 확인하고 선택하세요.</p>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto pb-5">
          <p className="sr-only" id="project-list-description">
            방향키 위아래로 프로젝트를 이동하고, Enter 또는 스페이스로 선택 프로젝트의 액션을 확인할 수 있습니다.
          </p>
          {orderedProjects.length > 0 ? (
            <div
              className="divide-y divide-border-subtle"
              role="listbox"
              aria-label="프로젝트 목록"
              aria-describedby="project-list-description"
            >
            {orderedProjects.map((project, index) => (
              <div key={project.id}>
                <div
                  className="group grid w-full grid-cols-1 items-start gap-3 border border-transparent px-4 py-4 text-left transition-all duration-150 hover:border-l-[3px] hover:border-l-accent hover:bg-accent-muted focus-visible:border-l-[3px] focus-visible:border-l-accent focus-visible:bg-accent-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-5 sm:py-5"
                  aria-describedby="project-list-description"
                  aria-label={`${project.name}, 역할 ${roleLabel[project.role]}, 멤버 ${project.members}명`}
                  aria-selected={project.id === selectedProject?.id}
                  onClick={() => setSelectedProject(project.id)}
                  onKeyDown={(event) => handleProjectKeyDown(event, index)}
                  ref={(element) => {
                    projectOptionRefs.current.set(project.id, element);
                  }}
                  role="option"
                  tabIndex={project.id === selectedProject?.id ? 0 : -1}
                >
                  <span className="min-w-0 flex flex-col gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="min-w-0 truncate text-lg font-bold tracking-[-0.015em]">{project.name}</span>
                      {project.id === lastRecentProjectId ? (
                        <span className="inline-flex h-6 shrink-0 items-center rounded-[5px] border border-[var(--draft-gold-border)] bg-[var(--draft-gold-bg)] px-2 text-[11px] font-semibold text-[var(--draft-gold-text)]">
                          최근 이용
                        </span>
                      ) : null}
                    </span>
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <DbmsBadge dbmsType={project.dbmsType} />
                      <Badge tone={roleBadgeTone(project.role)}>{roleLabel[project.role]}</Badge>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
                      <UserRound className="shrink-0" size={13} aria-hidden />
                      멤버 {project.members}명
                      <FolderOpen className="shrink-0" size={13} aria-hidden />
                      업무 {project.folders.length}개
                      <Clock className="shrink-0" size={13} aria-hidden />
                      마지막 수정 · {project.updatedAt}
                    </span>
                    {project.description ? (
                      <span className="min-w-0 line-clamp-2 text-xs text-text-muted">{project.description}</span>
                    ) : null}
                  </span>
                  <span className="flex w-full flex-row flex-wrap items-stretch gap-2 self-end sm:w-auto sm:flex-col sm:items-end">
                    {project.role === "OWNER" ? (
                      <Link
                        className="inline-flex h-8 w-full min-w-8 flex-1 items-center justify-center gap-2 rounded-md bg-accent px-2.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-accent-hover sm:w-28 sm:flex-none"
                        href={`/projects/${project.id}/edit`}
                      >
                        <Pencil size={16} aria-hidden />
                        프로젝트수정
                      </Link>
                    ) : null}
                    <Link
                      className="inline-flex h-8 w-full min-w-8 flex-1 items-center justify-center gap-2 rounded-md border border-border bg-surface px-2.5 text-xs font-semibold whitespace-nowrap text-text-primary transition-colors hover:border-accent hover:bg-accent-muted sm:w-28 sm:flex-none"
                      href={`/projects/${project.id}`}
                      onClick={() => markProjectListOpen(project.id)}
                    >
                      <Eye size={16} aria-hidden />
                      프로젝트열기
                    </Link>
                  </span>
                </div>
              </div>
            ))}
            </div>
          ) : (
            <div className="px-4 py-6">
              <p className="text-sm font-semibold">아직 프로젝트가 없습니다.</p>
              <p className="mt-1 text-sm text-text-secondary">새 프로젝트를 만들어 관리 해보세요.</p>
              <Link
                href="/projects/new"
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
              >
                <Sparkles size={16} aria-hidden />
                새 프로젝트
              </Link>
            </div>
          )}
        </div>
      </section>
    </section>
  );
}

function roleBadgeTone(role: keyof typeof roleLabel) {
  if (role === "OWNER") {
    return "green";
  }

  if (role === "EDITOR") {
    return "blue";
  }

  return "slate";
}

function formatLatestChangeSummary(summary: string) {
  const trimmedSummary = summary.trim();
  const sentence = /[.!?。]$/.test(trimmedSummary) ? trimmedSummary : `${trimmedSummary}.`;

  return `마지막으로 ${sentence}`;
}

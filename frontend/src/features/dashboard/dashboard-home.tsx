"use client";

import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Database,
  Eye,
  FolderOpen,
  History,
  LayoutDashboard,
  ListChecks,
  Sparkles,
  Share2,
  Trash2,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DbmsBadge } from "@/components/ui/dbms-badge";
import { dbmsLabel, roleLabel } from "@/lib/format/domain";
import { getRecentDashboardWork } from "@/features/dashboard/dashboard-recent-work.mjs";
import {
  DashboardTrashSection,
  type DeletedDashboardProject,
} from "@/features/dashboard/dashboard-trash-section";

const RECENT_PROJECT_IDS_KEY = "weberd.recentProjectIds.v1";
const RECENT_SHARED_PROJECTS_KEY = "weberd.recentSharedProjects.v1";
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

type SharedProjectVisit = {
  shareToken: string;
  projectId: string;
  name: string;
  dbmsType: keyof typeof dbmsLabel;
  viewedAt: string;
};

type DashboardDesignHealth = {
  totalIssueCount: number;
  summary: {
    missingPrimaryKeyTables: number;
    emptyTables: number;
    isolatedTables: number;
    missingDescriptions: number;
  };
  projects: {
    projectId: string;
    projectName: string;
    issueCount: number;
    summary: {
      missingPrimaryKeyTables: number;
      emptyTables: number;
      isolatedTables: number;
      missingDescriptions: number;
    };
    categories: {
      key: string;
      label: string;
      description: string;
      count: number;
      items: string[];
      hiddenItemCount: number;
    }[];
    hiddenCategoryCount: number;
  }[];
};

const dashboardMenus = [
  { label: "최근 본 프로젝트", icon: Clock },
  { label: "내 프로젝트", icon: FolderOpen },
  { label: "공유 프로젝트", icon: Share2 },
  { label: "설계 점검", icon: ListChecks },
  { label: "최근 변경", icon: History },
  { label: "휴지통", icon: Trash2 },
] as const;

type DashboardMenuLabel = (typeof dashboardMenus)[number]["label"];

export function DashboardHome({
  currentUserId,
  deletedProjects = [],
  designHealth,
  projects,
}: {
  currentUserId: string;
  deletedProjects?: DeletedDashboardProject[];
  designHealth: DashboardDesignHealth;
  projects: DashboardProject[];
}) {
  const [activeDashboardMenu, setActiveDashboardMenu] = useState<DashboardMenuLabel>("최근 본 프로젝트");
  const [recentProjectIds, setRecentProjectIds] = useState<string[]>([]);
  const [sharedVisits, setSharedVisits] = useState<SharedProjectVisit[]>([]);
  const invitedProjects = projects.filter((project) => project.role !== "OWNER");
  const recentWork = useMemo(
    () => getRecentDashboardWork(projects, recentProjectIds, currentUserId),
    [currentUserId, projects, recentProjectIds],
  );
  const recentProjects = useMemo(
    () =>
      recentProjectIds
        .map((projectId) => projects.find((project) => project.id === projectId))
        .filter((project): project is DashboardProject => Boolean(project)),
    [projects, recentProjectIds],
  );

  useEffect(() => {
    try {
      const rawProjectIds = window.localStorage.getItem(RECENT_PROJECT_IDS_KEY);
      const parsedProjectIds = rawProjectIds ? JSON.parse(rawProjectIds) : [];
      if (Array.isArray(parsedProjectIds)) {
        const nextProjectIds = parsedProjectIds
          .filter((projectId): projectId is string => typeof projectId === "string")
          .slice(0, MAX_RECENT_PROJECT_COUNT);

        queueMicrotask(() => {
          setRecentProjectIds(nextProjectIds);
        });
      }

      const rawSharedVisits = window.localStorage.getItem(RECENT_SHARED_PROJECTS_KEY);
      const parsedSharedVisits = rawSharedVisits ? JSON.parse(rawSharedVisits) : [];
      if (Array.isArray(parsedSharedVisits)) {
        const nextSharedVisits = parsedSharedVisits.filter(isSharedProjectVisit);

        queueMicrotask(() => {
          setSharedVisits(nextSharedVisits);
        });
      }
    } catch {}
  }, []);

  const stats = [
    { label: "내 프로젝트", value: projects.length, icon: FolderOpen },
    { label: "점검 필요", value: designHealth.totalIssueCount, icon: ListChecks },
    { label: "PK 누락", value: designHealth.summary.missingPrimaryKeyTables, icon: AlertTriangle },
    { label: "설명 누락", value: designHealth.summary.missingDescriptions, icon: Database },
  ];

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em]">대시보드</h1>
          <p className="mt-1 text-sm text-text-secondary">최근 작업, 내 프로젝트, 공유 링크 기록을 한곳에서 확인합니다.</p>
        </div>
        <Link
          href="/projects/new"
          className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          <Sparkles size={16} aria-hidden />
          새 프로젝트
        </Link>
      </div>

      <section
        className="grid overflow-hidden rounded-lg border border-border bg-surface shadow-[0_2px_10px_rgb(20_25_35/4%)] sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-border-subtle"
        aria-label="대시보드 요약"
      >
        {stats.map(({ icon: Icon, label, value }) => (
          <div
            key={label}
            className="border-b border-border-subtle px-5 py-4 last:border-b-0 xl:border-r xl:border-b-0 xl:last:border-r-0"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-text-secondary">{label}</p>
              <Icon size={16} className={label === "PK 누락" && value > 0 ? "text-warning" : "text-text-muted"} aria-hidden />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-[-0.02em] text-text-primary">{value}</p>
          </div>
        ))}
      </section>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[224px_minmax(0,1fr)]">
        <aside className="rounded-lg border border-border bg-surface p-2 shadow-[0_2px_10px_rgb(20_25_35/4%)] lg:self-start" aria-label="대시보드 메뉴">
          <nav className="flex gap-1 overflow-x-auto lg:flex-col" role="tablist">
            {dashboardMenus.map(({ icon: Icon, label }) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={activeDashboardMenu === label}
                onClick={() => setActiveDashboardMenu(label)}
                className={`inline-flex h-10 shrink-0 items-center gap-2.5 rounded-md border px-3 text-sm font-semibold transition-colors ${
                  activeDashboardMenu === label
                    ? "border-accent/25 bg-accent-muted text-accent"
                    : "border-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                }`}
              >
                <Icon size={16} aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 space-y-4">
          {activeDashboardMenu === "최근 본 프로젝트" ? (
          <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-[0_2px_10px_rgb(20_25_35/4%)]">
            <SectionHeader title="최근 본 프로젝트" description="최근 열어본 프로젝트와 공유 링크로 본 프로젝트입니다." />
            {recentWork ? (
              <div className="border-b border-border-subtle bg-background/50 px-4 py-3.5">
                <div className="rounded-md border border-[var(--info-border)] border-l-[3px] border-l-accent bg-[var(--info-bg)] px-4 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--info-text)]">바로 이어가기</p>
                      <p className="mt-1 truncate text-base font-bold tracking-[-0.01em]">
                        {recentWork.projectName} · {recentWork.diagramName ?? recentWork.folderName ?? "프로젝트"}
                      </p>
                      <p className="mt-1 font-mono text-xs text-text-secondary">마지막 작업 · {recentWork.updatedAt}</p>
                    </div>
                    <Link
                      href={recentWork.href}
                      className="inline-flex h-8 items-center gap-2 rounded-md bg-accent px-3 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                    >
                      <ArrowUpRight size={15} aria-hidden />
                      열기
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}
            <div className="divide-y divide-border-subtle">
              {recentProjects.length === 0 && sharedVisits.length === 0 ? (
                <EmptyState title="최근 본 프로젝트가 없습니다." description="프로젝트를 열거나 공유 링크로 접근하면 여기에 표시됩니다." />
              ) : null}
              {recentProjects.map((project) => (
                <ProjectRow key={project.id} project={project} badge={roleLabel[project.role]} href={`/projects/${project.id}`} />
              ))}
              {sharedVisits.map((visit) => (
                <SharedProjectRow key={visit.shareToken} visit={visit} />
              ))}
            </div>
          </section>
          ) : null}

          {activeDashboardMenu === "내 프로젝트" ? (
          <section className="rounded-lg border border-border-subtle bg-surface">
            <SectionHeader title="내 프로젝트" description="내가 소유자이거나 편집자로 참여 중인 프로젝트입니다." />
            <div className="divide-y divide-border-subtle">
              {projects.length > 0 ? (
                projects.map((project) => (
                  <ProjectRow key={project.id} project={project} badge={roleLabel[project.role]} href={`/projects/${project.id}`} />
                ))
              ) : (
                <EmptyState title="아직 프로젝트가 없습니다." description="새 프로젝트를 만들어 ERD 작업 공간을 시작하세요." />
              )}
            </div>
          </section>
          ) : null}

          {activeDashboardMenu === "공유 프로젝트" ? (
          <section className="rounded-lg border border-border-subtle bg-surface">
            <SectionHeader title="공유 프로젝트" description="초대받은 프로젝트와 링크로 본 프로젝트를 구분해 확인합니다." />
            <div className="grid gap-0 divide-y divide-border-subtle lg:grid-cols-2 lg:divide-x lg:divide-y-0">
              <div>
                <SubsectionTitle title="초대받은 프로젝트" />
                <div className="divide-y divide-border-subtle">
                  {invitedProjects.length > 0 ? (
                    invitedProjects.map((project) => (
                      <ProjectRow key={project.id} project={project} badge="편집자" href={`/projects/${project.id}`} compact />
                    ))
                  ) : (
                    <EmptyState title="초대받은 프로젝트가 없습니다." description="멤버로 추가된 프로젝트가 여기에 표시됩니다." />
                  )}
                </div>
              </div>
              <div>
                <SubsectionTitle title="링크로 본 프로젝트" />
                <div className="divide-y divide-border-subtle">
                  {sharedVisits.length > 0 ? (
                    sharedVisits.map((visit) => <SharedProjectRow key={visit.shareToken} visit={visit} compact />)
                  ) : (
                    <EmptyState title="링크로 본 프로젝트가 없습니다." description="로그인 상태에서 공유 링크를 열면 기록됩니다." />
                  )}
                </div>
              </div>
            </div>
          </section>
          ) : null}

          {activeDashboardMenu === "설계 점검" ? (
          <section className="rounded-lg border border-border-subtle bg-surface">
            <SectionHeader title="설계 점검" description="프로젝트별 누락 항목을 최신 데이터 기준으로 확인합니다." />
            <div className="divide-y divide-border-subtle">
              {designHealth.projects.length > 0 ? (
                designHealth.projects.map((projectHealth) => (
                  <div key={projectHealth.projectId} className="px-4 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-bold">{projectHealth.projectName}</h3>
                          <Badge tone="orange">총 {projectHealth.issueCount}건</Badge>
                        </div>
                        <p className="mt-1 text-xs text-text-muted">
                          PK 누락 {projectHealth.summary.missingPrimaryKeyTables} · 관계 없음 {projectHealth.summary.isolatedTables} · 설명 누락 {projectHealth.summary.missingDescriptions}
                        </p>
                      </div>
                      <Link
                        href={`/projects/${projectHealth.projectId}`}
                        className="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-accent px-2.5 text-xs font-semibold whitespace-nowrap text-text-primary hover:bg-accent-muted"
                      >
                        <Eye size={15} aria-hidden />
                        프로젝트 열기
                      </Link>
                    </div>
                    <div className="mt-3 grid gap-3 lg:grid-cols-3">
                      {projectHealth.categories.map((category) => (
                        <div key={category.key} className="rounded-md border border-border-subtle bg-surface-muted px-3 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold">{category.label}</p>
                            <span className="text-xs font-semibold text-text-muted">{category.count}건</span>
                          </div>
                          <ul className="mt-2 space-y-1 text-xs text-text-secondary">
                            {category.items.map((item) => (
                              <li key={item} className="truncate">
                                {item}
                              </li>
                            ))}
                          </ul>
                          {category.hiddenItemCount > 0 ? (
                            <p className="mt-2 text-xs font-semibold text-text-muted">외 {category.hiddenItemCount}개</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                    {projectHealth.hiddenCategoryCount > 0 ? (
                      <p className="mt-3 text-xs text-text-muted">그 외 점검 유형 {projectHealth.hiddenCategoryCount}개가 더 있습니다.</p>
                    ) : null}
                  </div>
                ))
              ) : (
                <EmptyState title="점검할 항목이 없습니다." description="현재 접근 가능한 프로젝트에서 주요 설계 누락 항목이 발견되지 않았습니다." />
              )}
            </div>
          </section>
          ) : null}

          {activeDashboardMenu === "최근 변경" ? (
          <section className="rounded-lg border border-border-subtle bg-surface">
            <SectionHeader title="최근 변경" description="프로젝트 변경 이력 요약은 이후 대시보드 집계로 확장합니다." />
            <div className="p-4">
              <div className="rounded-md border border-border-subtle bg-surface-muted px-3 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Activity size={16} className="text-text-muted" aria-hidden />
                  최근 변경 요약
                </div>
                <p className="mt-2 text-sm text-text-secondary">현재는 각 프로젝트 화면의 최근 변경 이력 패널에서 확인할 수 있습니다.</p>
              </div>
            </div>
          </section>
          ) : null}

          {activeDashboardMenu === "휴지통" ? (
          <section className="rounded-lg border border-border-subtle bg-surface">
            <SectionHeader title="휴지통" description="삭제한 프로젝트를 복구하거나 확인 입력 후 영구 삭제할 수 있습니다." />
            <DashboardTrashSection deletedProjects={deletedProjects} />
          </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function SectionHeader({ description, title }: { description: string; title: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-border-subtle px-4 py-3">
      <LayoutDashboard size={18} className="mt-0.5 text-text-muted" aria-hidden />
      <div>
        <h2 className="text-base font-bold tracking-normal">{title}</h2>
        <p className="mt-1 text-sm text-text-secondary">{description}</p>
      </div>
    </div>
  );
}

function SubsectionTitle({ title }: { title: string }) {
  return <h3 className="border-b border-border-subtle px-4 py-3 text-sm font-bold tracking-normal">{title}</h3>;
}

function ProjectRow({
  badge,
  compact = false,
  href,
  project,
}: {
  badge: string;
  compact?: boolean;
  href: string;
  project: DashboardProject;
}) {
  return (
    <div className={`grid gap-3 px-4 ${compact ? "py-3" : "py-4"} sm:grid-cols-[minmax(0,1fr)_auto]`}>
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="min-w-0 truncate text-sm font-bold">{project.name}</p>
          <DbmsBadge dbmsType={project.dbmsType} />
          <Badge tone={project.role === "OWNER" ? "green" : "blue"}>{badge}</Badge>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
          <UserRound size={13} aria-hidden />
          멤버 {project.members}명
          <FolderOpen size={13} aria-hidden />
          업무 {project.folders.length}개
          <Clock size={13} aria-hidden />
          마지막 수정 · {project.updatedAt}
        </div>
        {project.description && !compact ? <p className="mt-2 line-clamp-2 text-xs text-text-muted">{project.description}</p> : null}
      </div>
      <Link
        href={href}
        className="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-accent px-2.5 text-xs font-semibold whitespace-nowrap text-text-primary hover:bg-accent-muted"
      >
        <Eye size={15} aria-hidden />
        프로젝트 열기
      </Link>
    </div>
  );
}

function SharedProjectRow({ compact = false, visit }: { compact?: boolean; visit: SharedProjectVisit }) {
  return (
    <div className={`grid gap-3 px-4 ${compact ? "py-3" : "py-4"} sm:grid-cols-[minmax(0,1fr)_auto]`}>
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="min-w-0 truncate text-sm font-bold">{visit.name}</p>
          <DbmsBadge dbmsType={visit.dbmsType} />
          <Badge tone="slate">공유 링크 뷰어</Badge>
        </div>
        <p className="mt-2 text-xs text-text-muted">링크로 본 프로젝트 · 열 때 공유 링크 상태를 다시 확인합니다.</p>
      </div>
      <Link
        href={`/share/${visit.shareToken}`}
        className="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-accent px-2.5 text-xs font-semibold whitespace-nowrap text-text-primary hover:bg-accent-muted"
      >
        <Eye size={15} aria-hidden />
        공유 링크 열기
      </Link>
    </div>
  );
}

function EmptyState({ description, title }: { description: string; title: string }) {
  return (
    <div className="px-4 py-5">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 text-sm text-text-secondary">{description}</p>
    </div>
  );
}

function isSharedProjectVisit(value: unknown): value is SharedProjectVisit {
  if (!value || typeof value !== "object") {
    return false;
  }

  const visit = value as Partial<SharedProjectVisit>;

  return (
    typeof visit.shareToken === "string" &&
    typeof visit.projectId === "string" &&
    typeof visit.name === "string" &&
    typeof visit.viewedAt === "string" &&
    typeof visit.dbmsType === "string" &&
    visit.dbmsType in dbmsLabel
  );
}

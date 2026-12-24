/* eslint-disable react-hooks/error-boundaries */
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectChangeActionType, ProjectChangeTargetType } from "@prisma/client";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { DbmsBadge } from "@/components/ui/dbms-badge";
import { ProjectChangeHistoryList } from "@/features/projects/project-change-history-list";
import { requireUser } from "@/server/auth/session";
import {
  getProjectChangeHistoryFilterOptions,
  listProjectChangeLogs,
} from "@/server/projects/change-history";
import { PermissionError } from "@/server/projects/permissions";
import { getProjectShellForUser } from "@/server/projects/queries";

type ProjectHistoryPageProps = {
  params: Promise<{
    projectId: string;
  }>;
  searchParams: Promise<{
    actionType?: string;
    actorId?: string;
    cursor?: string;
    from?: string;
    targetType?: string;
    to?: string;
  }>;
};

const pageSize = 30;

export default async function ProjectHistoryPage({ params, searchParams }: ProjectHistoryPageProps) {
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/projects/${projectId}/history`);

  try {
    const [{ project, role }, logs, options] = await Promise.all([
      getProjectShellForUser(projectId, user.id),
      listProjectChangeLogs(projectId, user.id, {
        actionType: parseActionType(query.actionType),
        actorId: query.actorId,
        cursor: query.cursor,
        from: parseDate(query.from, "start"),
        targetType: parseTargetType(query.targetType),
        to: parseDate(query.to, "end"),
        take: pageSize + 1,
      }),
      getProjectChangeHistoryFilterOptions(projectId, user.id),
    ]);
    const visibleLogs = logs.slice(0, pageSize);
    const nextCursor = logs.length > pageSize ? visibleLogs.at(-1)?.id : null;

    return (
      // 다른 일반 페이지와 동일한 전역 헤더(Web ERD 로고, 피드백, 내정보)를 유지하기 위해 project/changeHistory 헤더 분기를 사용하지 않는다.
      <AppShell feedbackContext={{ projectId }} user={user}>
        <main className="min-h-[calc(100dvh-3.5rem)] bg-background px-4 py-5">
          <div className="mx-auto max-w-6xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <Link className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-text-primary" href={`/projects/${projectId}`}>
                  <ArrowLeft size={14} aria-hidden />
                  프로젝트로 돌아가기
                </Link>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h1 className="truncate text-2xl font-bold">프로젝트 변경 이력</h1>
                  <DbmsBadge dbmsType={project.dbmsType} />
                  <Badge tone={role === "OWNER" ? "green" : "blue"}>{role === "OWNER" ? "소유자" : "편집자"}</Badge>
                </div>
                <p className="mt-1 text-sm text-text-secondary">{project.name}에서 저장된 주요 변경을 최신순으로 확인합니다.</p>
              </div>
            </div>

            <ProjectChangeHistoryList
              filterOptions={options}
              filters={{
                actionType: query.actionType,
                actorId: query.actorId,
                from: query.from,
                targetType: query.targetType,
                to: query.to,
              }}
              initialItems={visibleLogs.map((log) => ({
                ...log,
                createdAt: log.createdAt.toISOString(),
              }))}
              initialNextCursor={nextCursor ?? null}
              key={[query.targetType, query.actionType, query.actorId, query.from, query.to].join(":")}
              projectId={projectId}
            />
          </div>
        </main>
      </AppShell>
    );
  } catch (error) {
    if (!(error instanceof PermissionError)) {
      throw error;
    }

    return (
      <AppShell user={user}>
        <main className="min-h-[calc(100dvh-3.5rem)] bg-background px-4 py-16">
          <div className="mx-auto max-w-lg rounded-md border border-border-subtle bg-surface p-6">
            <h1 className="text-lg font-bold">변경 이력을 볼 수 없습니다.</h1>
            <p className="mt-2 text-sm text-text-secondary">공유 링크 사용자는 프로젝트 변경 이력에 접근할 수 없습니다.</p>
            <Link className="mt-4 inline-flex h-9 items-center rounded-md bg-accent px-3 text-sm font-semibold text-white hover:bg-blue-700" href={`/projects/${projectId}`}>
              프로젝트로 돌아가기
            </Link>
          </div>
        </main>
      </AppShell>
    );
  }
}

function parseTargetType(value?: string) {
  return Object.values(ProjectChangeTargetType).includes(value as ProjectChangeTargetType)
    ? (value as ProjectChangeTargetType)
    : undefined;
}

function parseActionType(value?: string) {
  return Object.values(ProjectChangeActionType).includes(value as ProjectChangeActionType)
    ? (value as ProjectChangeActionType)
    : undefined;
}

function parseDate(value: string | undefined, boundary: "start" | "end") {
  if (!value) {
    return undefined;
  }

  const date = new Date(`${value}T${boundary === "start" ? "00:00:00" : "23:59:59"}`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

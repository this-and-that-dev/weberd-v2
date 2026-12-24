import { ArrowLeft, Database, FolderTree, Info, UserPlus } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { prisma } from "@/lib/db/prisma";
import { getProjectSettingsForUser } from "@/server/projects/queries";
import { requireUser } from "@/server/auth/session";
import { ProjectDeleteCollapse } from "@/features/projects/project-delete-collapse";
import { ProjectEditForm } from "@/features/projects/project-edit-form";
import { deleteProjectAction } from "@/server/actions/platform";

type EditProjectPageProps = {
  params: Promise<{
    projectId: string;
  }>;
  searchParams: Promise<{
    error?: string;
    saved?: string;
  }>;
};

type ProjectMember = {
  id: string;
  role: "OWNER" | "EDITOR";
  user: {
    id: string;
    image: string | null;
    name: string | null;
    email: string | null;
  };
};

export default async function EditProjectPage({ params, searchParams }: EditProjectPageProps) {
  const [{ projectId }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/projects/${projectId}/edit`);

  const [{ project, availableMembers }, constraintNamingRules] = await Promise.all([
    getProjectSettingsForUser(projectId, user.id),
    prisma.projectConstraintNamingRule.findMany({
      where: {
        projectId,
      },
      orderBy: {
        type: "asc",
      },
      select: {
        format: true,
        prefix: true,
        separator: true,
        type: true,
      },
    }),
  ]);

  const editableMembers = project.members as ProjectMember[];
  const editorMembers = editableMembers.filter((member) => member.role === "EDITOR");
  const initialEditorMembers = editorMembers.map((member) => ({
    id: member.user.id,
    image: member.user.image,
    name: member.user.name,
    email: member.user.email,
  }));
  const selectableMembers = availableMembers.map((member) => ({
    id: member.id,
    image: member.image,
    name: member.name ?? "이름 없음",
    email: member.email ?? "",
  }));

  return (
    <AppShell user={user}>
      <main className="flex flex-1 justify-center p-4">
        <section className="w-full max-w-5xl overflow-hidden rounded-lg border border-border-subtle bg-surface">
          <div className="border-b border-border-subtle px-5 py-4">
            <Link
              className="mb-4 inline-flex h-8 items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary"
              href="/"
            >
              <ArrowLeft size={14} aria-hidden />
              대시보드로 돌아가기
            </Link>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div id="members">
                <h1 className="text-2xl font-bold">프로젝트 수정</h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-text-secondary">
                  프로젝트는 DBMS, 멤버, 업무, ERD를 관리하는 최상위 작업 공간입니다.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-5 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5 lg:rounded-md lg:border lg:border-border-subtle lg:p-4">
              <ProjectEditForm
                dbmsType={project.dbmsType}
                error={query.error}
                constraintNamingRules={constraintNamingRules}
                initialEditorMembers={initialEditorMembers}
                projectDescription={project.description}
                projectId={project.id}
                projectName={project.name}
                saved={query.saved}
                selectableMembers={selectableMembers}
              />
            </div>

            <aside className="hidden space-y-3 rounded-md border border-border-subtle p-4 lg:block">
              <h2 className="text-sm font-semibold">설명</h2>

              <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Database size={16} aria-hidden />
                  DBMS 선택 기준
                </div>
                <p className="mt-2 text-xs leading-5 text-text-secondary">
                  생성 후 DBMS는 MVP에서 변경할 수 없습니다. 타입 변환과 검증 재실행이 필요한 작업이기 때문입니다.
                </p>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FolderTree size={16} aria-hidden />
                  업무 폴더
                </div>
                <p className="mt-2 text-xs leading-5 text-text-secondary">
                  프로젝트 수정은 기본 정보만 반영됩니다. 업무 폴더는 별도 관리 영역에서 변경하세요.
                </p>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <UserPlus size={16} aria-hidden />
                  멤버 권한
                </div>
                <p className="mt-2 text-xs leading-5 text-text-muted">
                  새 멤버는 현재 멤버로 추가됩니다. 소유자 추가와 소유권 이전은 MVP에서 제공하지 않습니다.
                </p>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface-muted p-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Info size={16} aria-hidden />
                  저장 후 이동
                </div>
                <p className="mt-2 text-xs leading-5 text-text-secondary">저장 후 프로젝트 상세 화면으로 이동합니다.</p>
              </div>
            </aside>
          </div>

          <ProjectDeleteCollapse
            action={deleteProjectAction}
            projectId={project.id}
            projectName={project.name}
          />
        </section>
      </main>
    </AppShell>
  );
}

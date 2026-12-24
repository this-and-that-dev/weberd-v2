import { AppShell } from "@/components/layout/app-shell";
import { formatDashboardDateTime } from "@/features/dashboard/dashboard-date-format.mjs";
import { DashboardHome } from "@/features/dashboard/dashboard-home";
import type { ProjectMemberRoleLabel } from "@/lib/format/domain";
import { requireUser } from "@/server/auth/session";
import { listLatestDashboardChangeLogSummaries } from "@/server/projects/change-history";
import {
  listDashboardDesignHealthForUser,
  listDeletedProjectsForUser,
  listProjectsForUser,
} from "@/server/projects/queries";

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [projects, deletedProjects, latestChangeSummaryByProjectId, designHealth] = await Promise.all([
    listProjectsForUser(user.id),
    listDeletedProjectsForUser(user.id),
    listLatestDashboardChangeLogSummaries(user.id),
    listDashboardDesignHealthForUser(user.id),
  ]);

  return (
    <AppShell user={user}>
      <main className="flex min-h-0 flex-1 justify-center overflow-auto p-4 sm:p-6" aria-label="대시보드">
        <DashboardHome
          currentUserId={user.id}
          deletedProjects={deletedProjects.map((project) => ({
            dbmsType: project.dbmsType,
            deletedAt: project.deletedAt ? formatDashboardDateTime(project.deletedAt) : "-",
            deletedByName: project.deletedBy?.name ?? null,
            description: project.description,
            folderCount: project._count.folders,
            id: project.id,
            memberCount: project._count.members,
            name: project.name,
          }))}
          designHealth={designHealth}
          projects={projects.map((project) => ({
            id: project.id,
            name: project.name,
            latestChangeSummary: latestChangeSummaryByProjectId.get(project.id) ?? null,
            description: project.description,
            dbmsType: project.dbmsType,
            updatedAt: formatDashboardDateTime(project.updatedAt),
            updatedAtTime: project.updatedAt.getTime(),
            role: project.members[0].role as ProjectMemberRoleLabel,
            members: project._count.members,
            folders: project.folders.map((folder) => ({
              id: folder.id,
              name: folder.name,
              updatedAt: formatDashboardDateTime(folder.updatedAt),
              updatedAtTime: folder.updatedAt.getTime(),
              updatedById: folder.updatedById,
              diagrams: folder.diagrams.map((diagram) => ({
                id: diagram.id,
                name: diagram.name,
                updatedAt: formatDashboardDateTime(diagram.updatedAt),
                updatedAtTime: diagram.updatedAt.getTime(),
                updatedById: diagram.updatedById,
              })),
            })),
          }))}
        />
      </main>
    </AppShell>
  );
}

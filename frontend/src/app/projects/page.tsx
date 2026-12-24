import { AppShell } from "@/components/layout/app-shell";
import { formatDashboardDateTime } from "@/features/dashboard/dashboard-date-format.mjs";
import { ProjectDashboard } from "@/features/dashboard/project-dashboard";
import type { ProjectMemberRoleLabel } from "@/lib/format/domain";
import { requireUser } from "@/server/auth/session";
import { listLatestDashboardChangeLogSummaries } from "@/server/projects/change-history";
import { listProjectsForUser } from "@/server/projects/queries";

export default async function ProjectsPage() {
  const user = await requireUser("/projects");
  const [projects, latestChangeSummaryByProjectId] = await Promise.all([
    listProjectsForUser(user.id),
    listLatestDashboardChangeLogSummaries(user.id),
  ]);

  return (
    <AppShell user={user}>
      <main className="flex min-h-0 flex-1 justify-center p-4 sm:p-6">
        <ProjectDashboard
          currentUserId={user.id}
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
